// Gmail sync, fully in the browser. Read-only scope; emails never leave this device.
import { state, save } from "./store.js";
import { buildQuery, suggest, parseFrom, isCompanyDomain, baseDomain } from "./email-rules.js";
import { setStatus } from "./gamify.js";
import { toast } from "./ui.js";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";
let token = null, tokenExpires = 0, gisPromise = null;

function loadGIS() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = resolve;
    s.onerror = () => { gisPromise = null; reject(new Error("Couldn't load Google sign-in. Are you online?")); };
    document.head.append(s);
  });
  return gisPromise;
}

async function getToken() {
  if (token && Date.now() < tokenExpires - 60_000) return token;
  const clientId = state.settings.gmail.clientId;
  if (!clientId) throw new Error("Add your Google Client ID in Settings first.");
  await loadGIS();
  return new Promise((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId, scope: SCOPE,
      callback: r => {
        if (r.error) return reject(new Error(r.error_description || r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return reject(new Error("Gmail read access wasn't granted."));
        token = r.access_token; tokenExpires = Date.now() + r.expires_in * 1000;
        resolve(token);
      },
      error_callback: e => reject(new Error(e.type === "popup_closed" ? "Sign-in window was closed." : e.message || "Sign-in failed.")),
    });
    client.requestAccessToken({ prompt: "" });
  });
}

async function api(path) {
  const res = await fetch(`${API}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) { token = null; throw new Error("Google sign-in expired. Tap Sync again."); }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const reason = body.error?.errors?.[0]?.reason || body.error?.status || "";
    const msg = body.error?.message || "";
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason + msg))
      throw new Error("Gmail API isn't enabled in the Google Cloud project that owns this Client ID. Enable it, wait a few minutes, then sync again.");
    if (/insufficient/i.test(reason + msg))
      throw new Error("Gmail read access wasn't granted. Sync again and tick the Gmail permission box.");
    throw new Error(`Gmail API error ${res.status}${msg ? `: ${msg}` : ""}`);
  }
  return res.json();
}

// Gmail snippets arrive HTML-escaped ("&#39;"). Decode to plain text safely.
function decode(s) {
  const t = document.createElement("textarea");
  t.innerHTML = s || "";
  return t.value;
}

let syncing = false;
export const isSyncing = () => syncing;

export async function syncGmail() {
  if (syncing) return;
  syncing = true;
  save(); // re-render to show "Syncing…"
  try {
    await getToken();
    const g = state.settings.gmail;
    const q = encodeURIComponent(buildQuery(g.lastSyncAt));
    const seen = new Set(state.gmailSeenIds);
    let ids = [], pageToken = "";
    for (let page = 0; page < 3; page++) {
      const r = await api(`messages?q=${q}&maxResults=100${pageToken ? `&pageToken=${pageToken}` : ""}`);
      ids.push(...(r.messages || []).map(m => m.id));
      if (!(pageToken = r.nextPageToken)) break;
    }
    ids = ids.filter(id => !seen.has(id));

    const msgs = [];
    for (let i = 0; i < ids.length; i += 10) {
      const batch = await Promise.all(ids.slice(i, i + 10).map(id =>
        api(`messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`)));
      for (const m of batch) {
        const h = n => m.payload?.headers?.find(x => x.name.toLowerCase() === n)?.value || "";
        msgs.push({ msgId: m.id, date: new Date(+m.internalDate).toISOString(), from: h("from"), subject: h("subject"), snippet: decode(m.snippet) });
      }
    }
    msgs.sort((a, b) => a.date.localeCompare(b.date)); // oldest first, so statuses move forward in order

    let added = 0, auto = 0;
    for (const msg of msgs) {
      state.gmailSeenIds.push(msg.msgId);
      const s = suggest(state.applications, msg);
      if (!s) continue;
      const app = state.applications.find(a => a.id === s.applicationId);
      if (app && app.status === s.suggestedStatus) continue; // nothing to change
      if (g.autoApply && s.confidence === "high" && app) { applyToApp(app, s); auto++; continue; }
      state.gmailInbox.push(s);
      added++;
    }
    state.gmailSeenIds = state.gmailSeenIds.slice(-5000);
    g.lastSyncAt = new Date().toISOString();
    toast(added || auto ? `📧 ${added} update${added === 1 ? "" : "s"} to review${auto ? `, ${auto} applied automatically` : ""}` : "📧 Inbox checked. Nothing new.");
  } catch (e) {
    toast(e.message, { ms: 5000 });
  } finally {
    syncing = false;
    save();
  }
}

function rememberDomain(app, from) {
  const { domain } = parseFrom(from);
  if (isCompanyDomain(domain)) {
    const b = baseDomain(domain);
    if (!app.emailDomains.includes(b)) app.emailDomains.push(b);
  }
}

function applyToApp(app, s) {
  rememberDomain(app, s.from);
  if (app.status !== s.suggestedStatus) setStatus(app, s.suggestedStatus, "gmail");
}

const removeSuggestion = msgId => { state.gmailInbox = state.gmailInbox.filter(x => x.msgId !== msgId); };

export function acceptSuggestion(msgId, { applicationId, status } = {}) {
  const s = state.gmailInbox.find(x => x.msgId === msgId);
  if (!s) return;
  const app = state.applications.find(a => a.id === (applicationId ?? s.applicationId));
  removeSuggestion(msgId);
  if (app) applyToApp(app, { ...s, suggestedStatus: status || s.suggestedStatus });
  else save();
}

// Sender domain to remember for a new application created from an email.
export function domainsFor(from) {
  const { domain } = parseFrom(from);
  return isCompanyDomain(domain) ? [baseDomain(domain)] : [];
}

export function dismissSuggestion(msgId) { removeSuggestion(msgId); save(); }

export async function disconnectGmail() {
  try {
    if (token) { await loadGIS(); google.accounts.oauth2.revoke(token, () => {}); }
  } catch { /* offline: still clear local data */ }
  token = null;
  state.gmailInbox = [];
  state.gmailSeenIds = [];
  state.settings.gmail.lastSyncAt = null;
  save();
  toast("Gmail disconnected. Local Gmail data cleared.");
}

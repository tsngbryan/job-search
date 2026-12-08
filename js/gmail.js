// Gmail sync, fully in the browser. Read-only scope; emails never leave this device.
import { state, save } from "./store.js";
import { buildQuery, suggest, parseFrom, isCompanyDomain, baseDomain, RULES_VERSION } from "./email-rules.js";
import { iso } from "./util.js";
import { setStatus, addApplication, finish, autoGhost } from "./gamify.js";
import { toast, confetti } from "./ui.js";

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

// Pipeline order: an email only moves an application forward, except
// Rejected/Offer (always apply) and anything reviving a Ghosted application.
const RANK = { Wishlist: 0, Applied: 1, Screening: 2, Interview: 3, Offer: 4 };
function shouldMove(app, status) {
  if (app.status === status) return false;
  if (status === "Rejected" || status === "Offer" || app.status === "Ghosted") return true;
  if (["Rejected", "Withdrawn", "Offer"].includes(app.status)) return false;
  return (RANK[status] ?? 0) > (RANK[app.status] ?? 0);
}

const emailDay = msg => iso(new Date(msg.date)); // local calendar day of the email

// Apply one email: create the application, move its status, or queue it for review.
function processMessage(msg) {
  const s = suggest(state.applications, msg);
  if (!s) return "ignored";
  const app = state.applications.find(a => a.id === s.applicationId);
  const day = emailDay(msg);
  if (s.suggestedStatus === "Applied") {
    if (app) {
      app.gmailMsgIds.push(msg.msgId);
      rememberDomain(app, msg.from);
      if (app.status === "Wishlist") { setStatus(app, "Applied", "gmail", { quiet: true, batch: true, date: day }); return "updated"; }
      return "already tracked";
    }
    addApplication({
      company: s.guess.company || "Unknown company", role: s.guess.role || "", source: s.source,
      emailDomains: domainsFor(msg.from), gmailMsgIds: [msg.msgId], via: "gmail",
      notes: s.guess.company ? "" : `From email: ${msg.subject}`,
    }, { quiet: true, batch: true, date: day });
    return "created";
  }
  if (app) {
    app.gmailMsgIds.push(msg.msgId);
    rememberDomain(app, msg.from);
    if (!shouldMove(app, s.suggestedStatus)) return "no change";
    setStatus(app, s.suggestedStatus, "gmail", { quiet: true, batch: true, date: day });
    return "updated";
  }
  // A status email we can't match to an application: ask the user.
  state.gmailInbox.push(s);
  return "needs review";
}

export async function syncGmail({ rescan = false } = {}) {
  if (syncing) return;
  syncing = true;
  save(); // re-render to show "Syncing…"
  try {
    await getToken();
    const g = state.settings.gmail;
    // New rules (or a manual re-scan): look at everything since the scan-from date again.
    if (rescan || g.rulesVersion !== RULES_VERSION) {
      g.lastSyncAt = null; state.gmailSeenIds = []; state.gmailInbox = [];
    }
    const q = encodeURIComponent(buildQuery(g.lastSyncAt, g.scanFrom));
    const seen = new Set(state.gmailSeenIds);
    const used = new Set(state.applications.flatMap(a => a.gmailMsgIds || []));
    let ids = [], pageToken = "";
    for (let page = 0; page < 5; page++) {
      const r = await api(`messages?q=${q}&maxResults=100${pageToken ? `&pageToken=${pageToken}` : ""}`);
      ids.push(...(r.messages || []).map(m => m.id));
      if (!(pageToken = r.nextPageToken)) break;
    }
    ids = ids.filter(id => !seen.has(id) && !used.has(id));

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

    const counts = {};
    const log = [];
    for (const msg of msgs) {
      state.gmailSeenIds.push(msg.msgId);
      const result = processMessage(msg);
      counts[result] = (counts[result] || 0) + 1;
      log.push({ date: msg.date, from: msg.from, subject: msg.subject, result });
    }
    finish(false);           // goal bonuses and badges for everything imported
    const ghosted = autoGhost();
    state.gmailSeenIds = state.gmailSeenIds.slice(-5000);
    state.gmailLog = log.reverse().slice(0, 300);
    g.lastSyncAt = new Date().toISOString();
    g.rulesVersion = RULES_VERSION;

    const parts = [];
    if (counts.created) parts.push(`${counts.created} new application${counts.created === 1 ? "" : "s"}`);
    if (counts.updated) parts.push(`${counts.updated} status update${counts.updated === 1 ? "" : "s"}`);
    if (counts["needs review"]) parts.push(`${counts["needs review"]} to review`);
    if (ghosted) parts.push(`${ghosted} marked ghosted`);
    toast(parts.length ? `📧 ${parts.join(" · ")}` : `📧 Checked ${msgs.length} email${msgs.length === 1 ? "" : "s"}. Nothing new.`, { ms: 5000 });
    if (counts.created || counts.updated) confetti();
  } catch (e) {
    toast(e.message, { ms: 6000 });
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
  (app.gmailMsgIds ||= []).push(s.msgId);
  if (app.status !== s.suggestedStatus) setStatus(app, s.suggestedStatus, "gmail", { date: emailDay(s) });
  else save();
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

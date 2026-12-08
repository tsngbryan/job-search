// Gmail section of Settings: Client ID, setup help, auto-apply, disconnect.
import { state, save } from "../store.js";
import { esc } from "../util.js";
import { toast } from "../ui.js";

export function renderGmailSettings(el) {
  const g = state.settings.gmail;
  const origin = location.origin;
  el.innerHTML = `
    <h2>📧 Gmail auto-tracking</h2>
    <p class="muted small">Reads job emails (read-only). Confirmation emails become applications on the day you applied,
    and later emails (screening, interview, offer, rejection) update them by themselves. Emails it can't match wait for you on Today. It all happens in this browser:
    emails go straight from Google to this device and are never sent anywhere else. Only message IDs are kept.</p>
    <form class="stack gm-form" autocomplete="off">
      <label>Google OAuth Client ID<input name="clientId" placeholder="xxxx.apps.googleusercontent.com" value="${esc(g.clientId)}"></label>
      <label>Scan emails from<input name="scanFrom" type="date" value="${esc(g.scanFrom)}"></label>
    </form>
    ${g.clientId ? `<div class="row"><button class="btn primary" data-gm="sync">↻ Sync now</button><button class="btn" data-gm="rescan">Re-scan from start date</button><button class="btn" data-gm="disconnect">Disconnect Gmail</button></div>` : ""}
    ${state.gmailLog.length ? `<details><summary>What the last sync saw (${state.gmailLog.length} emails)</summary>
      <p class="small muted">If a real application shows as "ignored", tell me its subject line and I can add a rule.</p>
      <div class="scanlog">${state.gmailLog.map(l => `<div><b>${esc(l.result)}</b> · ${esc(l.subject)}<br><span class="muted">${esc(l.from)} · ${new Date(l.date).toLocaleDateString()}</span></div>`).join("")}</div>
    </details>` : ""}
    <details class="help"><summary>One-time setup (about 10 minutes)</summary>
      <ol class="small">
        <li>Open <a href="https://console.cloud.google.com/" target="_blank" rel="noopener">Google Cloud Console</a> and create a project (any name, e.g. "Job Quest").</li>
        <li>Go to <b>APIs &amp; Services → Library</b>, search for <b>Gmail API</b> and click <b>Enable</b>.</li>
        <li>Go to <b>OAuth consent screen</b> (Google Auth Platform). Choose <b>External</b>, fill in the app name and your email.
          Leave it in <b>Testing</b> and add your own Gmail address under <b>Test users</b>.</li>
        <li>Go to <b>Credentials → Create credentials → OAuth client ID</b>. Type: <b>Web application</b>.
          Under <b>Authorized JavaScript origins</b> add <code>https://tsngbryan.github.io</code> and <code>http://localhost:8000</code>.</li>
        <li>Copy the <b>Client ID</b> and paste it above. (It isn't a secret.)</li>
        <li>Tap <b>Sync now</b>. Google will warn the app is unverified. That's expected for a personal app: click
          <b>Continue</b> and allow read access.</li>
      </ol>
      <p class="small muted">The Google sign-in lasts about an hour, so a sync may show a quick Google popup. Sync runs when you tap it, not in the background.
      You're on <code>${esc(origin)}</code>; this origin must be in the list from step 4.</p>
    </details>`;

  el.querySelector(".gm-form").addEventListener("change", e => {
    const t = e.target;
    if (t.name === "clientId") g.clientId = t.value.trim();
    if (t.name === "scanFrom") { g.scanFrom = t.value; g.lastSyncAt = null; state.gmailSeenIds = []; }
    save(t.name === "scanFrom"); // re-render after a Client ID change so Sync buttons appear
    toast("Saved", { ms: 1000 });
  });
  el.addEventListener("click", async e => {
    const act = e.target.closest("[data-gm]")?.dataset.gm;
    if (!act) return;
    const gm = await import("../gmail.js");
    if (act === "sync") { location.hash = "#/today"; gm.syncGmail(); }
    if (act === "rescan") { location.hash = "#/today"; gm.syncGmail({ rescan: true }); }
    if (act === "disconnect" && confirm("Disconnect Gmail and clear pending suggestions?")) gm.disconnectGmail();
  });
}

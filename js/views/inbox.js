// "Inbox updates" card on Today: Gmail suggestions to accept, change or dismiss.
import { state } from "../store.js";
import { STATUSES, COPY, XP } from "../content.js";
import { esc, fmtDate } from "../util.js";
import { statusPill } from "./jobs.js";
import { openAppForm } from "./forms.js";

const sinceSync = iso => {
  if (!iso) return "never";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export async function renderInboxCard(el) {
  const g = state.settings.gmail;
  if (!g.clientId) { el.innerHTML = ""; return; }
  const gm = await import("../gmail.js");
  const items = [...state.gmailInbox].sort((a, b) => b.date.localeCompare(a.date));
  const appName = id => state.applications.find(a => a.id === id);
  const appOptions = sel => `<option value="">— pick application —</option>` + state.applications
    .map(a => `<option value="${a.id}" ${a.id === sel ? "selected" : ""}>${esc(a.company)} · ${esc(a.role)}</option>`).join("");

  el.innerHTML = `<section class="inbox-box">
    <div class="row-between"><h2>📧 Inbox updates ${items.length ? `<span class="pill">${items.length}</span>` : ""}</h2>
      <button class="chip" data-gm="sync" ${gm.isSyncing() ? "disabled" : ""}>${gm.isSyncing() ? "Syncing…" : "↻ Sync Gmail"}</button></div>
    <p class="muted small">Last checked ${sinceSync(g.lastSyncAt)}.${items.length ? " These emails couldn't be matched to an application:" : ""}</p>
    ${items.map(s => {
      const app = appName(s.applicationId);
      const rejected = s.suggestedStatus === "Rejected" && app;
      return `<div class="suggest" data-id="${esc(s.msgId)}">
        <div class="row-between"><span class="small muted">${esc(s.from)} · ${fmtDate(s.date.slice(0, 10))}</span>${statusPill(s.suggestedStatus)}</div>
        <div class="subj">${esc(s.subject)}</div>
        <div class="small muted">${esc(s.snippet)}</div>
        ${rejected ? `<div class="soft small">${esc(COPY.rejection(app.company))} (+${XP.rejection} XP Resilience)</div>` : ""}
        ${app ? `<div class="small">Match: <b>${esc(app.company)}</b> · ${esc(app.role)} <span class="muted">(${s.confidence} confidence)</span></div>` : ""}
        <details class="small"><summary>Change match</summary>
          <div class="grid2"><select data-field="app">${appOptions(s.applicationId)}</select>
          <select data-field="status">${STATUSES.map(x => `<option ${x.id === s.suggestedStatus ? "selected" : ""}>${x.id}</option>`).join("")}</select></div>
        </details>
        <div class="row">
          ${app ? `<button class="chip on" data-gm="accept">✓ Accept</button>` : ""}
          ${!app ? `<button class="chip on" data-gm="add">＋ Add as new application</button>` : ""}
          <button class="chip" data-gm="dismiss">Dismiss</button>
        </div></div>`;
    }).join("") || `<p class="muted small">All caught up. New applications and status changes from your emails are added automatically. Tap Sync after you apply.</p>`}
  </section>`;

  el.onclick = e => {
    const b = e.target.closest("[data-gm]");
    if (!b) return;
    const row = b.closest(".suggest");
    const id = row?.dataset.id;
    const s = state.gmailInbox.find(x => x.msgId === id);
    const pickedApp = row?.querySelector('[data-field="app"]').value;
    const pickedStatus = row?.querySelector('[data-field="status"]').value;
    if (b.dataset.gm === "sync") gm.syncGmail();
    else if (b.dataset.gm === "dismiss") gm.dismissSuggestion(id);
    else if (b.dataset.gm === "accept") gm.acceptSuggestion(id, { applicationId: pickedApp || s.applicationId, status: pickedStatus });
    else if (b.dataset.gm === "add") {
      if (pickedApp) { gm.acceptSuggestion(id, { applicationId: pickedApp, status: pickedStatus }); return; }
      // Let the user check the guessed company/role before saving.
      openAppForm({
        ...s.guess, status: pickedStatus || "Applied", via: "gmail",
        dateApplied: s.date.slice(0, 10), emailDomains: gm.domainsFor(s.from),
      }, () => gm.dismissSuggestion(id));
    }
  };
  // Picking an app in "Change match" turns "Add as new" into "Use this application".
  el.onchange = e => {
    if (e.target.dataset.field !== "app") return;
    const btn = e.target.closest(".suggest").querySelector('[data-gm="add"]');
    if (btn) btn.textContent = e.target.value ? "✓ Accept for this application" : "＋ Add as new application";
  };
}

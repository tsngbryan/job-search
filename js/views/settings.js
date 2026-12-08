import { state, save, exportJSON, exportCSV, importJSON, resetAll, backupFilename } from "../store.js";
import { APP_VERSION, WHATS_NEW, STYLES } from "../content.js";
import { esc, download, today, daysBetween, applyTheme } from "../util.js";
import { toast, modal } from "../ui.js";
import { openWeeklyReview } from "./review.js";
import { renderGmailSettings } from "./gmail-settings.js";

export function renderSettings(root) {
  const s = state.settings;
  const lastBackup = s.lastBackupAt ? daysBetween(s.lastBackupAt.slice(0, 10), today()) : null;
  const backupDue = state.applications.length > 0 && (lastBackup === null || lastBackup > 7);
  root.innerHTML = `
    <header class="page-head"><h1>Settings</h1></header>
    <section class="card">
      <h2>You</h2>
      <form class="grid2 prefs" autocomplete="off">
        <label class="full">Name<input name="name" value="${esc(s.name)}"></label>
        <label>Daily goal<input name="dailyGoal" type="number" min="1" max="50" value="${s.dailyGoal}"></label>
        <label>Weekly goal<input name="weeklyGoal" type="number" min="1" max="200" value="${s.weeklyGoal}"></label>
        <label class="full">Mark as ghosted after this many days with no news<input name="ghostDays" type="number" min="3" max="90" value="${s.ghostDays}"></label>
        <label class="full">Theme<select name="theme">
          ${["system", "light", "dark"].map(t => `<option ${s.theme === t ? "selected" : ""}>${t}</option>`).join("")}
        </select></label>
      </form>
      <button class="btn" data-act="review">🪞 Do a weekly review now</button>
    </section>

    <section class="card">
      <h2>Style</h2>
      <div class="style-grid">${STYLES.map(x => `<button class="style-pick ${(s.style || "doodle") === x.id ? "on" : ""}" data-style="${x.id}">
        <span class="swatch">${x.swatch.map(c => `<i style="background:${c}"></i>`).join("")}</span>
        <b>${esc(x.name)}</b><span class="small muted">${esc(x.desc)}</span></button>`).join("")}</div>
      <p class="muted small">Light or dark follows the Theme setting above.</p>
    </section>

    <section class="card">
      <h2>Backup</h2>
      ${backupDue ? `<div class="banner warn">💾 ${lastBackup === null ? "You haven't backed up yet." : `Last backup was ${lastBackup} days ago.`} Your data lives only on this device.</div>` : ""}
      <p class="muted small">Your data lives only in this browser on this device. Export a backup now and then.
      ${s.lastBackupAt ? `Last backup: ${new Date(s.lastBackupAt).toLocaleDateString()}.` : "No backup yet."}</p>
      <div class="stack">
        <button class="btn primary" data-act="json">💾 Export backup (JSON)</button>
        <button class="btn" data-act="csv">📊 Export applications (CSV)</button>
        <label class="btn file">📂 Import backup<input type="file" accept="application/json,.json" hidden></label>
      </div>
    </section>

    <section class="card" id="gmail-settings"></section>

    <section class="card">
      <h2>Danger zone</h2>
      <button class="btn danger" data-act="reset">Reset all data</button>
    </section>

    <p class="muted small center">Job Quest v${APP_VERSION} · ${esc(WHATS_NEW)}</p>
    <p class="center"><button class="btn" data-act="update">↻ Check for updates</button></p>`;

  renderGmailSettings(root.querySelector("#gmail-settings"));

  root.querySelector(".prefs").addEventListener("change", e => {
    const { name, value } = e.target;
    s[name] = ["dailyGoal", "weeklyGoal", "ghostDays"].includes(name) ? Math.max(1, +value || 1) : value.trim();
    save(true);
    if (name === "theme") applyTheme(value);
    toast("Saved", { ms: 1000 });
  });

  root.querySelector('input[type="file"]').addEventListener("change", async e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!confirm("Importing replaces all data on this device with the backup. Continue?")) return;
    try { importJSON(await file.text()); toast("Backup restored ✨"); }
    catch (err) { toast(`Import failed: ${err.message}`, { ms: 5000 }); }
  });

  root.addEventListener("click", e => {
    const pick = e.target.closest(".style-pick");
    if (pick) {
      s.style = pick.dataset.style;
      document.documentElement.dataset.style = s.style;
      save(true);
      root.querySelectorAll(".style-pick").forEach(b => b.classList.toggle("on", b === pick));
      return;
    }
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "json") { download(backupFilename("json"), exportJSON()); toast("Backup downloaded 💾"); }
    else if (act === "csv") download(backupFilename("csv"), exportCSV(), "text/csv;charset=utf-8");
    else if (act === "review") openWeeklyReview();
    else if (act === "update") forceUpdate();
    else if (act === "reset") modal(`<h2>Reset everything?</h2>
      <p>This deletes all applications, wins, XP and settings on this device. Export a backup first if you might want it back.</p>
      <form class="stack"><input name="confirm" placeholder='Type RESET to confirm' autocomplete="off">
      <div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn danger">Reset</button></div></form>`,
      (m, close) => m.querySelector("form").addEventListener("submit", ev => {
        ev.preventDefault();
        if (ev.target.confirm.value !== "RESET") { toast("Type RESET in capitals to confirm"); return; }
        resetAll(); close(); location.hash = "#/today"; toast("Fresh start 🌱");
      }));
  });
}

// Drop the offline copy and reload from the server. Your data (localStorage) is untouched.
async function forceUpdate() {
  toast("Checking for updates…");
  try {
    const regs = await navigator.serviceWorker?.getRegistrations() || [];
    await Promise.all(regs.map(r => r.unregister()));
    const keys = await caches?.keys() || [];
    await Promise.all(keys.map(k => caches.delete(k)));
  } catch { /* ignore */ }
  location.reload();
}

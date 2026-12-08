// Wins & badges: your level, the badge shelf, and a simple list of wins.
import { state, save } from "../store.js";
import { BADGES, WIN_EMOJIS, WIN_EXAMPLES, COPY } from "../content.js";
import { esc, fmtDate } from "../util.js";
import { addWin, reached, levelInfo } from "../gamify.js";
import { toast } from "../ui.js";

// Older versions logged badges and level-ups as wins; the badge shelf covers those now.
const isLegacyAuto = w => w.auto && /^(Earned the |Reached level )/.test(w.text);

export function renderWins(root) {
  const lv = levelInfo();
  const earned = new Map(state.progress.badges.map(b => [b.id, b.earnedAt]));
  const badges = [...BADGES].sort((a, b) => earned.has(b.id) - earned.has(a.id));
  const rejections = state.applications.filter(a => reached(a, "Rejected")).length;
  const wins = state.wins.filter(w => !isLegacyAuto(w));
  let emoji = WIN_EMOJIS[0];

  root.innerHTML = `
    <header class="page-head"><h1>Wins & badges</h1></header>

    <section class="card level-card">
      <div class="lvl">${lv.level}</div>
      <div class="grow" style="flex:1">
        <b>${esc(lv.title)}</b>
        <div class="bar xp"><span style="width:${lv.pct * 100}%"></span></div>
        <span class="small muted">${lv.xp} XP${lv.next ? ` · ${lv.next - lv.xp} to level ${lv.level + 1}` : ""}</span>
        ${rejections ? `<div class="small muted">🌱 ${COPY.resilience(rejections)}</div>` : ""}
      </div>
    </section>

    <h2 class="section-title">Badges <span class="muted small">${earned.size} of ${BADGES.length}</span></h2>
    <div class="badges">${badges.map(b => `<div class="badge ${earned.has(b.id) ? "on" : ""}" title="${esc(b.hint)}">
      <div class="badge-emoji">${b.emoji}</div><b>${esc(b.name)}</b>
      <span class="small muted">${earned.has(b.id) ? `Earned ${fmtDate(earned.get(b.id).slice(0, 10))}` : esc(b.hint)}</span></div>`).join("")}</div>

    <h2 class="section-title">Wins</h2>
    <section class="card">
      <p class="muted small">Good things worth remembering, big or small. Interviews and offers are added for you.</p>
      <form class="win-form" autocomplete="off">
        <div class="row">
          <select name="emoji" style="width:auto">${WIN_EMOJIS.map(e => `<option>${e}</option>`).join("")}</select>
          <input name="text" placeholder="e.g. ${esc(WIN_EXAMPLES[wins.length % WIN_EXAMPLES.length])}" required style="flex:1;width:auto">
          <button class="btn primary">Add</button>
        </div>
      </form>
      ${wins.length ? `<ul class="win-list">${wins.map(w => `<li>
        <span class="win-emoji">${esc(w.emoji)}</span>
        <span class="grow">${esc(w.text)}<br><span class="small muted">${fmtDate(w.date)}</span></span>
        <button class="x" data-del="${esc(w.id)}" aria-label="delete">✕</button></li>`).join("")}</ul>`
        : `<p class="muted small center">Your first win is waiting. Even "sent a message I was nervous about" counts.</p>`}
    </section>`;

  root.addEventListener("click", e => {
    const del = e.target.closest("[data-del]");
    if (!del) return;
    const idx = state.wins.findIndex(w => w.id === del.dataset.del);
    const [w] = state.wins.splice(idx, 1);
    save();
    toast("Win removed", { action: "Undo", onAction: () => { state.wins.splice(idx, 0, w); save(); } });
  });
  root.querySelector(".win-form").addEventListener("submit", e => {
    e.preventDefault();
    emoji = e.target.emoji.value;
    addWin(e.target.text.value.trim(), emoji);
  });
}

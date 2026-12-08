import { state, save } from "../store.js";
import { BADGES, WIN_EMOJIS, WIN_EXAMPLES, COPY } from "../content.js";
import { esc, fmtDate } from "../util.js";
import { addWin, reached } from "../gamify.js";
import { toast } from "../ui.js";

const TINTS = ["#fde68a", "#fbcfe8", "#bbf7d0", "#bfdbfe", "#ddd6fe", "#fed7aa"];

export function renderWins(root) {
  const earned = new Map(state.progress.badges.map(b => [b.id, b.earnedAt]));
  const rejections = state.applications.filter(a => reached(a, "Rejected")).length;
  const next = [10, 25, 50, 100].find(n => n > rejections);
  let emoji = WIN_EMOJIS[0];

  root.innerHTML = `
    <header class="page-head"><h1>Wins jar 🫙</h1></header>
    <section class="card">
      <form class="win-form" autocomplete="off">
        <div class="chips">${WIN_EMOJIS.map((e, i) => `<button type="button" class="emoji ${i ? "" : "on"}" data-emoji="${e}">${e}</button>`).join("")}</div>
        <div class="row"><input name="text" placeholder="${esc(WIN_EXAMPLES[state.wins.length % WIN_EXAMPLES.length])}…" required><button class="btn primary">Add</button></div>
      </form>
    </section>

    <section class="card resilience">
      <div class="big-num">🌱 ${rejections}</div>
      <div>${COPY.resilience(rejections)}${next ? `<br><span class="muted small">${next - rejections} more to the next Resilience badge.</span>` : ""}</div>
    </section>

    <div class="wins-grid">
      ${state.wins.length ? state.wins.map((w, i) => `<div class="win" style="--t:${TINTS[i % TINTS.length]}">
        <div class="win-emoji">${esc(w.emoji)}</div><div>${esc(w.text)}</div>
        <div class="row-between small"><span class="muted">${fmtDate(w.date)}</span><button class="x" data-del="${esc(w.id)}" aria-label="delete">✕</button></div></div>`).join("")
        : WIN_EXAMPLES.slice(0, 3).map((t, i) => `<div class="win ghost" style="--t:${TINTS[i]}"><div class="win-emoji">${WIN_EMOJIS[i]}</div><div>${t}</div><div class="muted small">example</div></div>`).join("")}
    </div>

    <h2 class="section-title">Badges <span class="muted small">${earned.size} / ${BADGES.length}</span></h2>
    <div class="badges">${BADGES.map(b => `<div class="badge ${earned.has(b.id) ? "on" : ""}" title="${esc(b.hint)}">
      <div class="badge-emoji">${b.emoji}</div><b>${esc(b.name)}</b>
      <span class="small muted">${earned.has(b.id) ? fmtDate(earned.get(b.id).slice(0, 10)) : esc(b.hint)}</span></div>`).join("")}</div>`;

  root.addEventListener("click", e => {
    const em = e.target.closest("[data-emoji]");
    if (em) { emoji = em.dataset.emoji; root.querySelectorAll("[data-emoji]").forEach(x => x.classList.toggle("on", x === em)); return; }
    const del = e.target.closest("[data-del]");
    if (del) {
      const idx = state.wins.findIndex(w => w.id === del.dataset.del);
      const [w] = state.wins.splice(idx, 1);
      save();
      toast("Win removed", { action: "Undo", onAction: () => { state.wins.splice(idx, 0, w); save(); } });
    }
  });
  root.querySelector(".win-form").addEventListener("submit", e => {
    e.preventDefault();
    addWin(e.target.text.value.trim(), emoji);
  });
}

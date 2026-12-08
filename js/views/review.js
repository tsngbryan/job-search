// Weekly review modal.
import { state } from "../store.js";
import { today, addDays, weekStart, dayOfWeek, fmtDate } from "../util.js";
import { appsInWeek, addReview } from "../gamify.js";
import { modal, formData } from "../ui.js";

// The week being reviewed: on Sunday it's this week, otherwise last week.
export const reviewWeek = () => (dayOfWeek(today()) === 0 ? weekStart(today()) : weekStart(addDays(today(), -7)));

// Banner shows on Sunday or Monday when that week has no review yet.
export function reviewWeekDue() {
  const d = dayOfWeek(today());
  if (d !== 0 && d !== 1) return false;
  return !state.reviews.some(r => r.weekOf === reviewWeek());
}

function weekNumbers(ws) {
  const end = addDays(ws, 7), inWeek = d => d >= ws && d < end;
  return {
    apps: appsInWeek(ws),
    effort: state.effort.filter(e => inWeek(e.date)).length,
    wins: state.wins.filter(w => inWeek(w.date)).length,
    moves: state.applications.reduce((n, a) => n + a.history.filter(h => inWeek(h.date) && !["Applied", "Wishlist"].includes(h.status)).length, 0),
  };
}

export function openWeeklyReview() {
  const ws = reviewWeek(), n = weekNumbers(ws);
  const prev = state.reviews.find(r => r.weekOf === addDays(ws, -7));
  modal(`
    <h2>Weekly review 🪞</h2>
    <p class="muted">Week of ${fmtDate(ws)}</p>
    <div class="stat-row">
      <div><b>${n.apps}</b><span>applications</span></div>
      <div><b>${n.effort}</b><span>effort actions</span></div>
      <div><b>${n.moves}</b><span>status moves</span></div>
      <div><b>${n.wins}</b><span>wins</span></div>
    </div>
    ${prev?.focus ? `<p class="soft">Last week's focus: “${prev.focus.replace(/</g, "&lt;")}”</p>` : ""}
    <form class="stack">
      <label>What worked?<textarea name="worked" rows="2"></textarea></label>
      <label>What didn't?<textarea name="didnt" rows="2"></textarea></label>
      <label>One focus for next week<input name="focus"></label>
      <div class="row-end"><button type="button" class="btn" data-close>Later</button><button class="btn primary">Save · +20 XP</button></div>
    </form>`, (root, close) => {
    root.querySelector("form").addEventListener("submit", e => {
      e.preventDefault();
      addReview({ weekOf: ws, ...formData(e.target), stats: n });
      close();
    });
  });
}

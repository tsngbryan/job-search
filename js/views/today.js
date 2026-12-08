import { state, save } from "../store.js";
import { AFFIRMATIONS, EFFORT_TYPES, MOODS, COPY } from "../content.js";
import { today, addDays, weekStart, dayOfWeek, daysBetween, esc, fmtDate } from "../util.js";
import { appsOn, appsInWeek, streakInfo, levelInfo, addApplication, logEffort, setMood, setStatus } from "../gamify.js";
import { openAppForm } from "./forms.js";
import { openWeeklyReview, reviewWeekDue } from "./review.js";
import { renderInboxCard } from "./inbox.js";
import { toast } from "../ui.js";
import { heatmap } from "./heatmap.js";

function ring(done, goal) {
  const pct = Math.min(1, goal ? done / goal : 0), r = 52, c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 120 120" class="ring" aria-label="${done} of ${goal} applications today">
    <circle cx="60" cy="60" r="${r}" class="ring-bg"/>
    <circle cx="60" cy="60" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/>
    <text x="60" y="58" class="ring-num">${done}/${goal}</text>
    <text x="60" y="78" class="ring-lbl">today</text></svg>`;
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function nudges() {
  const t = today();
  const due = state.applications.filter(a => a.nextFollowUp && a.nextFollowUp <= t
    && !["Offer", "Rejected", "Withdrawn", "Ghosted"].includes(a.status));
  return { due, stale: [] }; // stale applications are now ghosted automatically
}

export function renderToday(root) {
  const t = today(), s = state.settings;
  const doneToday = appsOn(t), week = appsInWeek(weekStart(t));
  const st = streakInfo(), lv = levelInfo();
  const dayIdx = Math.floor(Date.parse(t) / 864e5);
  const quote = AFFIRMATIONS[dayIdx % AFFIRMATIONS.length];
  const { due, stale } = nudges();
  const todayMood = state.moods.find(m => m.date === t)?.value;
  const last3 = state.moods.filter(m => m.date > addDays(t, -3));
  const lowMood = last3.length && last3.reduce((x, m) => x + m.value, 0) / last3.length <= 2;
  const reviewDue = reviewWeekDue();
  const lastBackup = s.lastBackupAt ? daysBetween(s.lastBackupAt.slice(0, 10), t) : null;
  const backupDue = state.applications.length > 0 && (lastBackup === null || lastBackup > 7);
  const effortToday = state.effort.filter(e => e.date === t);

  root.innerHTML = `
  <header class="hero">
    <h1>${greeting()}${s.name ? `, ${esc(s.name)}` : ""} 👋</h1>
    <p class="affirm">“${esc(quote)}”</p>
  </header>

  ${reviewDue ? `<div class="banner" data-act="review">🪞 Your weekly review is ready. Two minutes, +20 XP. <b>Start →</b></div>` : ""}
  ${backupDue ? `<div class="banner warn" data-go="#/settings">💾 ${lastBackup === null ? "You haven't backed up yet." : `Last backup was ${lastBackup} days ago.`} Your data lives only on this device. <b>Back up →</b></div>` : ""}

  <div id="inbox-card"></div>

  <section class="card goals">
    ${ring(doneToday, s.dailyGoal)}
    <div class="goal-side">
      <div class="streak">🔥 <b>${st.streak}</b> day streak ${st.todayDone ? "<span class='pill ok'>today ✓</span>" : ""}</div>
      <div class="muted small">${st.freezeAvailable ? "🧊 Streak freeze ready this week" : "🧊 Freeze used this week"}</div>
      <div class="week">
        <div class="row-between small"><span>This week</span><span><b>${week}</b> / ${s.weeklyGoal}</span></div>
        <div class="bar"><span style="width:${Math.min(100, (week / s.weeklyGoal) * 100)}%"></span></div>
      </div>
      <div class="level small">Lv ${lv.level} · ${esc(lv.title)}
        <div class="bar xp"><span style="width:${lv.pct * 100}%"></span></div>
        <span class="muted">${lv.xp} XP${lv.next ? ` · ${lv.next - lv.xp} to next level` : ""}</span>
      </div>
    </div>
  </section>

  <section class="card">
    <div class="row-between"><h2>Activity</h2><a href="#/stats" class="small link">More →</a></div>
    ${heatmap(12)}
  </section>

  <section class="card">
    <h2>Quick add</h2>
    <form id="quick" class="quick" autocomplete="off">
      <input name="company" placeholder="Company" required>
      <input name="role" placeholder="Role" required>
      <input name="link" type="url" placeholder="Link (optional)">
      <button class="btn primary big">＋ Applied today</button>
    </form>
    <button class="link" data-act="details">Add with full details</button>
  </section>

  <section class="card">
    <h2>Log effort <span class="muted small">(2 a day keeps the streak)</span></h2>
    <div class="chips">
      ${EFFORT_TYPES.map(e => `<button class="chip big" data-effort="${e.id}">${e.emoji} ${e.label}</button>`).join("")}
    </div>
    ${effortToday.length ? `<p class="muted small">Today: ${effortToday.map(e => EFFORT_TYPES.find(x => x.id === e.type)?.emoji || "•").join(" ")}</p>` : `<p class="muted small">${COPY.restDay}</p>`}
  </section>

  ${due.length || stale.length ? `<section class="card">
    <h2>Follow-ups</h2>
    ${due.map(a => `<div class="nudge"><a href="#/job/${a.id}"><b>${esc(a.company)}</b> · ${esc(a.role)}</a>
      <span class="muted small">follow-up ${a.nextFollowUp === t ? "today" : "was due " + fmtDate(a.nextFollowUp)}</span>
      <div class="row"><button class="chip" data-done="${a.id}">✓ Done</button><button class="chip" data-snooze="${a.id}">+3 days</button></div></div>`).join("")}
    ${stale.map(a => `<div class="nudge"><a href="#/job/${a.id}"><b>${esc(a.company)}</b> · ${esc(a.role)}</a>
      <span class="muted small">${COPY.ghostPrompt}</span>
      <div class="row"><button class="chip" data-followed="${a.id}">📬 I followed up</button><button class="chip" data-ghost="${a.id}">👻 Ghosted</button></div></div>`).join("")}
  </section>` : ""}

  <section class="card">
    <h2>How are you feeling?</h2>
    <div class="moods">${MOODS.map((m, i) => `<button class="mood ${todayMood === i + 1 ? "on" : ""}" data-mood="${i + 1}" aria-label="mood ${i + 1}">${m}</button>`).join("")}</div>
    ${lowMood ? `<div class="soft">${COPY.heavyWeek} <a href="#/wins">Log a win →</a></div>` : ""}
  </section>`;

  renderInboxCard(root.querySelector("#inbox-card"));

  root.querySelector("#quick").addEventListener("submit", e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    addApplication({ company: f.company.trim(), role: f.role.trim(), link: f.link.trim() });
  });
  root.addEventListener("click", e => {
    const b = e.target.closest("[data-effort],[data-mood],[data-act],[data-go],[data-done],[data-snooze],[data-ghost],[data-followed]");
    if (!b) return;
    const app = id => state.applications.find(a => a.id === id);
    if (b.dataset.effort) logEffort(b.dataset.effort);
    else if (b.dataset.mood) setMood(+b.dataset.mood);
    else if (b.dataset.act === "details") openAppForm();
    else if (b.dataset.act === "review") openWeeklyReview();
    else if (b.dataset.go) location.hash = b.dataset.go;
    else if (b.dataset.done) { app(b.dataset.done).nextFollowUp = ""; logEffort("follow-up"); }
    else if (b.dataset.snooze) { app(b.dataset.snooze).nextFollowUp = addDays(t, 3); save(); toast("Snoozed 3 days"); }
    else if (b.dataset.ghost) setStatus(app(b.dataset.ghost), "Ghosted");
    else if (b.dataset.followed) {
      const a = app(b.dataset.followed);
      a.history.push({ status: a.status, date: t, via: "manual", note: "followed up" });
      a.nextFollowUp = addDays(t, 7);
      logEffort("follow-up");
    }
  });
}

import { state, save } from "../store.js";
import { AFFIRMATIONS, EFFORT_TYPES, DURATIONS, MOODS, MOOD_LABELS, MOOD_REASONS, COPY } from "../content.js";
import { today, addDays, weekStart, esc, fmtDate } from "../util.js";
import { appsOn, appsInWeek, streakInfo, levelInfo, logEffort, setMood, todayMood } from "../gamify.js";
import { openWeeklyReview, reviewWeekDue } from "./review.js";
import { toast } from "../ui.js";
import { monthCalendar } from "./heatmap.js";

// UI state that survives re-renders while the app is open.
const ui = { quoteShift: 0, calOffset: 0, workType: "", minutes: 0 };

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

const fmtMins = m => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);
const effortMeta = id => EFFORT_TYPES.find(e => e.id === id) || { emoji: "•", label: id, hint: "" };

function workCard(t) {
  const todays = state.effort.filter(e => e.date === t);
  const ws = weekStart(t);
  const week = state.effort.filter(e => e.date >= ws && e.date <= t);
  const weekMins = week.reduce((n, e) => n + (e.minutes || 0), 0);
  const type = effortMeta(ui.workType);
  return `<section class="card">
    <h2>What else did you work on?</h2>
    <p class="muted small">Applications aren't the only progress. Two of these in a day also keep your streak going.</p>
    <form class="work-form" autocomplete="off">
      <div class="chips">${EFFORT_TYPES.map(e => `<button type="button" class="chip sm ${ui.workType === e.id ? "on" : ""}" data-type="${e.id}">${e.emoji} ${e.label}</button>`).join("")}</div>
      ${ui.workType ? `
        <input name="note" placeholder="${esc(type.hint)}">
        <div class="row small"><span class="muted">How long?</span>
          ${DURATIONS.map(m => `<button type="button" class="chip sm ${ui.minutes === m ? "on" : ""}" data-min="${m}">${fmtMins(m)}</button>`).join("")}</div>
        <button class="btn primary">Log ${esc(type.label.toLowerCase())}</button>` : ""}
    </form>
    ${todays.length ? `<ul class="work-list">${todays.map(e => `<li><span>${effortMeta(e.type).emoji}</span>
      <span class="grow"><b>${esc(effortMeta(e.type).label)}</b>${e.note ? ` · ${esc(e.note)}` : ""}</span>
      ${e.minutes ? `<span class="muted small">${fmtMins(e.minutes)}</span>` : ""}
      <button class="x" data-del-work="${esc(e.id)}" aria-label="remove">✕</button></li>`).join("")}</ul>` : ""}
    <p class="muted small">This week: ${week.length} thing${week.length === 1 ? "" : "s"}${weekMins ? ` · ${fmtMins(weekMins)}` : ""}.
    ${todays.length ? "" : COPY.restDay}</p>
  </section>`;
}

function moodCard(t) {
  const m = todayMood();
  const last3 = state.moods.filter(x => x.date > addDays(t, -3));
  const lowMood = last3.length && last3.reduce((s, x) => s + x.value, 0) / last3.length <= 2;
  return `<section class="card">
    <h2>How are you feeling?</h2>
    <div class="moods">${MOODS.map((e, i) => `<button class="mood ${m?.value === i + 1 ? "on" : ""}" data-mood="${i + 1}" aria-label="${MOOD_LABELS[i]}">${e}</button>`).join("")}</div>
    ${m ? `<div class="mood-why">
      <span class="small muted">${MOOD_LABELS[m.value - 1]}. What's behind it? Pick any that fit.</span>
      <div class="chips">${MOOD_REASONS[m.value - 1].map(r => `<button class="chip sm ${m.reasons?.includes(r) ? "on" : ""}" data-reason="${esc(r)}">${esc(r)}</button>`).join("")}</div>
      <input class="mood-note" placeholder="Anything else? (optional)" value="${esc(m.note)}">
    </div>` : ""}
    ${lowMood ? `<div class="soft">${COPY.heavyWeek} <a href="#/wins">Log a win →</a></div>` : ""}
  </section>`;
}

export function renderToday(root) {
  const t = today(), s = state.settings;
  const doneToday = appsOn(t), week = appsInWeek(weekStart(t));
  const st = streakInfo(), lv = levelInfo();
  const dayIdx = Math.floor(Date.parse(t) / 864e5);
  const quote = AFFIRMATIONS[(dayIdx + ui.quoteShift) % AFFIRMATIONS.length];
  const due = state.applications.filter(a => a.nextFollowUp && a.nextFollowUp <= t
    && !["Offer", "Rejected", "Withdrawn", "Ghosted"].includes(a.status));

  root.innerHTML = `
  <header class="hero"><h1>${greeting()}${s.name ? `, ${esc(s.name)}` : ""} 👋</h1></header>

  <section class="card kind">
    <div class="kind-label">A kind word for today</div>
    <blockquote>“${esc(quote)}”</blockquote>
    <button data-act="quote">Another one ↻</button>
  </section>

  ${reviewWeekDue() ? `<div class="banner" data-act="review">🪞 Your weekly review is ready. Two minutes, +20 XP. <b>Start →</b></div>` : ""}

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

  <section class="card"><h2>Activity</h2>${monthCalendar(ui.calOffset)}</section>

  ${workCard(t)}

  ${due.length ? `<section class="card">
    <h2>Follow-ups</h2>
    ${due.map(a => `<div class="nudge"><a href="#/job/${a.id}"><b>${esc(a.company)}</b> · ${esc(a.role)}</a>
      <span class="muted small">follow-up ${a.nextFollowUp === t ? "today" : "was due " + fmtDate(a.nextFollowUp)}</span>
      <div class="row"><button class="chip" data-done="${a.id}">✓ Done</button><button class="chip" data-snooze="${a.id}">+3 days</button></div></div>`).join("")}
  </section>` : ""}

  ${moodCard(t)}`;

  const app = id => state.applications.find(a => a.id === id);
  root.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.act === "quote") { ui.quoteShift++; save(); } // save() re-renders the page
    else if (d.act === "review") openWeeklyReview();
    else if (d.cal) { ui.calOffset = Math.min(0, ui.calOffset + +d.cal); save(); }
    else if (d.type) { ui.workType = ui.workType === d.type ? "" : d.type; ui.minutes = 0; save(); root.querySelector('.work-form input[name="note"]')?.focus(); }
    else if (d.min) { ui.minutes = ui.minutes === +d.min ? 0 : +d.min; root.querySelectorAll("[data-min]").forEach(x => x.classList.toggle("on", +x.dataset.min === ui.minutes)); }
    else if (d.delWork) {
      const idx = state.effort.findIndex(x => x.id === d.delWork);
      const [gone] = state.effort.splice(idx, 1);
      save();
      toast("Removed", { action: "Undo", onAction: () => { state.effort.splice(idx, 0, gone); save(); } });
    }
    else if (d.mood) setMood(+d.mood);
    else if (d.reason) {
      const m = todayMood();
      m.reasons = m.reasons?.includes(d.reason) ? m.reasons.filter(r => r !== d.reason) : [...(m.reasons || []), d.reason];
      b.classList.toggle("on");
      save(true);
    }
    else if (d.done) { app(d.done).nextFollowUp = ""; logEffort("follow-up", `Followed up with ${app(d.done).company}`); }
    else if (d.snooze) { app(d.snooze).nextFollowUp = addDays(t, 3); save(); toast("Snoozed 3 days"); }
  });

  root.querySelector(".work-form").addEventListener("submit", e => {
    e.preventDefault();
    if (!ui.workType) return;
    const type = ui.workType, mins = ui.minutes;
    ui.workType = ""; ui.minutes = 0;
    logEffort(type, e.target.note.value.trim(), mins);
  });
  root.querySelector(".mood-note")?.addEventListener("change", e => { todayMood().note = e.target.value.trim(); save(true); toast("Saved", { ms: 1000 }); });
}

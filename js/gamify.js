// XP, levels, streaks, badges, goal bonuses — plus the actions that earn them.
import { state, save } from "./store.js";
import { XP, LEVELS, BADGES, COPY, EFFORT_TYPES } from "./content.js";
import { today, addDays, weekStart, uid, daysBetween } from "./util.js";
import { toast, confetti } from "./ui.js";

// ---------- counting helpers ----------
export const applied = () => state.applications.filter(a => a.dateApplied);
export const appsOn = d => state.applications.filter(a => a.dateApplied === d).length;
export const effortOn = d => state.effort.filter(e => e.date === d).length;
export function appsInWeek(ws) {
  const end = addDays(ws, 7);
  return state.applications.filter(a => a.dateApplied && a.dateApplied >= ws && a.dateApplied < end).length;
}
export const reached = (a, status) => a.status === status || a.history.some(h => h.status === status);

// ---------- levels ----------
export function levelInfo(xp = state.progress.xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const cur = LEVELS[i], next = LEVELS[i + 1];
  return {
    level: i + 1, title: cur.title, xp,
    next: next ? next.xp : null,
    pct: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1,
  };
}

// ---------- streak ----------
// A day counts if the daily application goal was met or 2+ effort actions were logged.
// One missed day per (Mon-start) week is covered by an automatic streak freeze.
export function streakInfo() {
  const t = today();
  const goal = state.settings.dailyGoal;
  const meaningful = d => appsOn(d) >= goal || effortOn(d) >= 2;
  const earliest = [...state.applications.map(a => a.dateApplied), ...state.effort.map(e => e.date)]
    .filter(Boolean).sort()[0] || t;
  const usedWeeks = new Set(), freezeDays = [];
  let streak = 0;
  let d = meaningful(t) ? t : addDays(t, -1); // today is still in progress
  while (d >= earliest) {
    if (meaningful(d)) { streak++; d = addDays(d, -1); continue; }
    const wk = weekStart(d);
    if (!usedWeeks.has(wk) && meaningful(addDays(d, -1))) {
      usedWeeks.add(wk); freezeDays.push(d); d = addDays(d, -1); continue;
    }
    break;
  }
  const wellRested = freezeDays.some(fd => fd < t && meaningful(addDays(fd, 1)));
  return { streak, freezeDays, todayDone: meaningful(t), freezeAvailable: !usedWeeks.has(weekStart(t)), wellRested };
}

// ---------- stats used by badges ----------
export function badgeStats() {
  const counts = {};
  for (const a of applied()) counts[a.dateApplied] = (counts[a.dateApplied] || 0) + 1;
  const s = streakInfo();
  state.progress.bestStreak = Math.max(state.progress.bestStreak || 0, s.streak);
  return {
    totalApps: applied().length,
    maxDayApps: Math.max(0, ...Object.values(counts)),
    bestStreak: state.progress.bestStreak,
    interviews: state.applications.filter(a => reached(a, "Interview")).length,
    offers: state.applications.filter(a => reached(a, "Offer")).length,
    weeklyGoalsMet: state.progress.bonusWeeks.length,
    networking: state.effort.filter(e => e.type === "networking").length,
    rejections: state.applications.filter(a => reached(a, "Rejected")).length,
    reviews: state.reviews.length,
    wellRested: s.wellRested,
  };
}

// ---------- awarding ----------
function autoWin(text, emoji) {
  state.wins.unshift({ id: uid(), date: today(), text, emoji, auto: true });
}

// quiet = no toast/confetti (used for bulk Gmail imports; a summary toast is shown instead).
export function award(xp, label, quiet = false) {
  const before = levelInfo().level;
  state.progress.xp += xp;
  if (!quiet) toast(`+${xp} XP · ${label}`);
  const after = levelInfo();
  if (after.level > before) {
    setTimeout(() => { toast(`Level up! You're now a ${after.title} 🎉`); confetti(true); }, 500);
  }
}

// Goal bonuses for every day/week that met its goal, including back-dated ones from Gmail.
function checkGoals() {
  const t = today(), p = state.progress;
  const days = [...new Set(applied().map(a => a.dateApplied))];
  for (const d of days) {
    if (appsOn(d) >= state.settings.dailyGoal && !p.bonusDays.includes(d)) {
      p.bonusDays.push(d);
      award(XP.dailyGoal, "Daily goal met! 🎯", d !== t);
      if (d === t) confetti();
    }
  }
  for (const ws of new Set(days.map(weekStart))) {
    if (appsInWeek(ws) >= state.settings.weeklyGoal && !p.bonusWeeks.includes(ws)) {
      p.bonusWeeks.push(ws);
      award(XP.weeklyGoal, "Weekly goal crushed! 🏆", ws !== weekStart(t));
      if (ws === weekStart(t)) confetti(true);
    }
  }
}

export function checkBadges() {
  const s = badgeStats();
  const have = new Set(state.progress.badges.map(b => b.id));
  for (const b of BADGES) {
    if (!have.has(b.id) && b.check(s)) {
      state.progress.badges.push({ id: b.id, earnedAt: new Date().toISOString() });
      setTimeout(() => { toast(`Badge unlocked: ${b.emoji} ${b.name}`); confetti(); }, 700);
    }
  }
}

// Recompute goals and badges, then save. Pass false to skip saving (batch work saves once at the end).
export function finish(doSave = true) { checkGoals(); checkBadges(); if (doSave) save(); }

// ---------- actions ----------
// opts: { quiet, date (YYYY-MM-DD of the event, e.g. the email's date), batch (don't save yet) }
export function addApplication(fields, opts = {}) {
  const t = today();
  const app = {
    id: uid(), company: "", role: "", link: "", location: "", salaryRange: "", source: "",
    status: "Applied", excitement: 3, resumeVersion: "", jobDescription: "", notes: "",
    nextFollowUp: "", contacts: [], interviews: [], history: [], emailDomains: [], gmailMsgIds: [],
    ...fields,
  };
  if (app.status !== "Wishlist" && !app.dateApplied) app.dateApplied = opts.date || t;
  if (app.status === "Wishlist") app.dateApplied = "";
  app.history.push({ status: app.status, date: opts.date || app.dateApplied || t, via: fields.via || "manual" });
  delete app.via;
  state.applications.unshift(app);
  if (app.dateApplied) {
    const left = state.settings.dailyGoal - appsOn(t);
    award(XP.application, left > 0 && app.dateApplied === t ? `${left} to go today!` : "Application sent!", opts.quiet);
    if (!opts.quiet) confetti();
  }
  finish(!opts.batch);
  return app;
}

const STATUS_XP = { Screening: XP.screening, Interview: XP.interview, Offer: XP.offer, Rejected: XP.rejection };

export function setStatus(app, status, via = "manual", opts = {}) {
  if (app.status === status) return;
  const q = opts.quiet, date = opts.date || today();
  const first = !reached(app, status);
  app.status = status;
  app.history.push({ status, date, via });
  if (status !== "Wishlist" && !app.dateApplied) {
    app.dateApplied = date;
    award(XP.application, "Application sent!", q);
  }
  if (first && STATUS_XP[status]) {
    if (status === "Rejected") award(XP.rejection, "Resilience", q);
    else award(STATUS_XP[status], `${status}! Nice work`, q);
  }
  if (first && status === "Interview") { autoWin(`Got an interview at ${app.company}`, "🎤"); if (!q) confetti(); }
  if (first && status === "Offer") { autoWin(`Got an offer from ${app.company}!`, "🏆"); confetti(true); }
  if (status === "Screening" && first && !q) confetti();
  if (status === "Rejected" && !q) setTimeout(() => toast(COPY.rejection(app.company)), 400);
  finish(!opts.batch);
}

// Applications with no news for `ghostDays` move to Ghosted by themselves.
export const lastUpdate = a => a.history.at(-1)?.date || a.dateApplied || "";
export function autoGhost() {
  const days = state.settings.ghostDays || 14, t = today();
  const stale = state.applications.filter(a => ["Applied", "Screening", "Interview"].includes(a.status)
    && lastUpdate(a) && daysBetween(lastUpdate(a), t) >= days);
  for (const a of stale) setStatus(a, "Ghosted", "auto", { quiet: true, batch: true, date: addDays(lastUpdate(a), days) });
  if (stale.length) save();
  return stale.length;
}

export function logEffort(type, note = "", minutes = 0) {
  state.effort.push({ id: uid(), date: today(), type, note, minutes });
  const label = EFFORT_TYPES.find(e => e.id === type)?.label || type;
  const s = streakInfo();
  award(XP.effort, `${label} logged${s.todayDone ? " · streak safe 🔥" : ""}`);
  finish();
}

export function addWin(text, emoji) {
  state.wins.unshift({ id: uid(), date: today(), text, emoji });
  award(XP.win, "Win logged 🌟");
  confetti();
  finish();
}

// Today's mood. Changing the face clears reasons picked for a different face.
export function setMood(value) {
  const t = today();
  const old = state.moods.find(m => m.date === t);
  state.moods = state.moods.filter(m => m.date !== t);
  state.moods.push({ date: t, value, reasons: old?.value === value ? old.reasons || [] : [], note: old?.note || "" });
  save();
}
export const todayMood = () => state.moods.find(m => m.date === today());

export function addReview(review) {
  state.reviews = state.reviews.filter(r => r.weekOf !== review.weekOf);
  state.reviews.push(review);
  state.settings.lastWeeklyReviewAt = new Date().toISOString();
  award(XP.review, "Weekly review done 🪞");
  finish();
}

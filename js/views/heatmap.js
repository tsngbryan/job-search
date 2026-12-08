// GitHub-style activity calendar: one square per day, darker = more applications.
import { state } from "../store.js";
import { today, addDays, weekStart, fmtDate, parse } from "../util.js";

export function heatmap(weeks = 12) {
  const t = today();
  const start = addDays(weekStart(t), -7 * (weeks - 1)); // a Monday
  const apps = {}, effort = {};
  for (const a of state.applications) if (a.dateApplied) apps[a.dateApplied] = (apps[a.dateApplied] || 0) + 1;
  for (const e of state.effort) effort[e.date] = (effort[e.date] || 0) + 1;
  const goal = state.settings.dailyGoal;
  const level = n => (n === 0 ? 0 : n < goal ? 1 : n < goal * 2 ? 2 : n < goal * 3 ? 3 : 4);

  let cells = "", months = "", lastMonth = -1, total = 0, activeDays = 0;
  for (let w = 0; w < weeks; w++) {
    const monday = addDays(start, w * 7);
    const m = parse(monday).getMonth();
    months += `<span style="grid-column:${w + 1}">${m !== lastMonth ? parse(monday).toLocaleDateString(undefined, { month: "short" }) : ""}</span>`;
    lastMonth = m;
    for (let d = 0; d < 7; d++) {
      const day = addDays(monday, d);
      if (day > t) { cells += `<i class="hm-cell future" style="grid-column:${w + 1};grid-row:${d + 1}"></i>`; continue; }
      const n = apps[day] || 0, e = effort[day] || 0;
      total += n; if (n || e) activeDays++;
      const tip = `${fmtDate(day)}: ${n} application${n === 1 ? "" : "s"}${e ? `, ${e} effort` : ""}`;
      cells += `<i class="hm-cell l${level(n)}${!n && e ? " effort" : ""}${day === t ? " today" : ""}" style="grid-column:${w + 1};grid-row:${d + 1}" title="${tip}"></i>`;
    }
  }
  return `<div class="heatmap">
    <div class="hm-months" style="grid-template-columns:repeat(${weeks},1fr)">${months}</div>
    <div class="hm-body"><div class="hm-days"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span></span></div>
    <div class="hm-grid" style="grid-template-columns:repeat(${weeks},1fr)">${cells}</div></div>
    <div class="row-between small muted"><span>${total} applications · ${activeDays} active days</span>
    <span class="hm-legend">Less <i class="hm-cell l0"></i><i class="hm-cell l1"></i><i class="hm-cell l2"></i><i class="hm-cell l3"></i><i class="hm-cell l4"></i> More</span></div>
  </div>`;
}

// One calendar month (Mon–Sun columns), each day coloured by applications sent.
// offset 0 = this month, -1 = last month.
export function monthCalendar(offset = 0) {
  const t = today();
  const first = parse(t); first.setDate(1); first.setMonth(first.getMonth() + offset);
  const year = first.getFullYear(), month = first.getMonth();
  const daysIn = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // blanks before the 1st (Mon-start)
  const apps = {}, effort = {};
  for (const a of state.applications) if (a.dateApplied) apps[a.dateApplied] = (apps[a.dateApplied] || 0) + 1;
  for (const e of state.effort) effort[e.date] = (effort[e.date] || 0) + 1;
  const goal = state.settings.dailyGoal;
  const level = n => (n === 0 ? 0 : n < goal ? 1 : n < goal * 2 ? 2 : n < goal * 3 ? 3 : 4);
  const pad = n => String(n).padStart(2, "0");

  let cells = "<i></i>".repeat(lead), total = 0, active = 0;
  for (let d = 1; d <= daysIn; d++) {
    const day = `${year}-${pad(month + 1)}-${pad(d)}`;
    const n = apps[day] || 0, e = effort[day] || 0;
    if (day <= t) { total += n; if (n || e) active++; }
    const cls = day > t ? "future" : `l${level(n)}${!n && e ? " effort" : ""}`;
    cells += `<i class="cal-day ${cls}${day === t ? " today" : ""}" title="${fmtDate(day)}: ${n} application${n === 1 ? "" : "s"}${e ? `, ${e} other` : ""}">${d}${n ? `<b>${n}</b>` : ""}</i>`;
  }
  const label = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  return `<div class="cal">
    <div class="row-between cal-head">
      <button class="chip" data-cal="-1" aria-label="Previous month">‹</button><b>${label}</b>
      <button class="chip" data-cal="1" aria-label="Next month" ${offset >= 0 ? "disabled" : ""}>›</button></div>
    <div class="cal-grid">${["M", "T", "W", "T", "F", "S", "S"].map(x => `<span>${x}</span>`).join("")}${cells}</div>
    <div class="row-between small muted"><span>${total} application${total === 1 ? "" : "s"} · ${active} active day${active === 1 ? "" : "s"}</span>
    <span class="hm-legend"><i class="hm-cell effort"></i> other work</span></div>
  </div>`;
}

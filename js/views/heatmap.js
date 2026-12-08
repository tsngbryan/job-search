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

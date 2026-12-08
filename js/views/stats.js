import { state } from "../store.js";
import { STATUSES, RESPONDED, MOODS } from "../content.js";
import { esc, today, addDays, weekStart, fmtDate } from "../util.js";
import { applied, reached } from "../gamify.js";
import { heatmap } from "./heatmap.js";

const responded = a => RESPONDED.some(s => reached(a, s));
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

function weeklyChart() {
  const ws0 = weekStart(today());
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(ws0, -7 * (7 - i)));
  const data = weeks.map(ws => {
    const end = addDays(ws, 7), inW = d => d && d >= ws && d < end;
    return { ws, apps: state.applications.filter(a => inW(a.dateApplied)).length, effort: state.effort.filter(e => inW(e.date)).length };
  });
  const max = Math.max(1, ...data.map(d => Math.max(d.apps, d.effort)));
  const W = 320, H = 140, bw = W / 8, base = H - 20;
  const bar = (x, v, cls) => `<rect class="${cls}" x="${x}" y="${base - (v / max) * (base - 14)}" width="${bw * 0.32}" height="${(v / max) * (base - 14)}" rx="3"><title>${v}</title></rect>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Applications and effort per week">
    ${data.map((d, i) => {
      const x = i * bw + bw * 0.15;
      return bar(x, d.apps, "c-apps") + bar(x + bw * 0.36, d.effort, "c-effort")
        + (d.apps ? `<text x="${x + bw * 0.16}" y="${base - (d.apps / max) * (base - 14) - 3}" class="c-val">${d.apps}</text>` : "")
        + `<text x="${i * bw + bw / 2}" y="${H - 5}" class="c-lbl">${fmtDate(d.ws)}</text>`;
    }).join("")}
    <line x1="0" x2="${W}" y1="${base}" y2="${base}" class="c-axis"/></svg>
    <div class="legend small"><span class="dot c-apps"></span>Applications <span class="dot c-effort"></span>Effort</div>`;
}

function groupRates(key) {
  const groups = {};
  for (const a of applied()) {
    const k = a[key] || "";
    if (!k) continue;
    (groups[k] ||= []).push(a);
  }
  return Object.entries(groups).filter(([, v]) => v.length >= 3)
    .map(([k, v]) => ({ k, n: v.length, rate: pct(v.filter(responded).length, v.length) }))
    .sort((x, y) => y.rate - x.rate);
}

function rateTable(title, rows) {
  if (!rows.length) return `<p class="muted small">${title}: needs at least 3 applications in a group.</p>`;
  return `<h3>${title}</h3>${rows.map((r, i) => `<div class="hbar"><span class="hbar-lbl">${i === 0 ? "⭐ " : ""}${esc(r.k)} <span class="muted">(${r.n})</span></span>
    <div class="bar"><span style="width:${r.rate}%"></span></div><span class="hbar-val">${r.rate}%</span></div>`).join("")}
    ${rows.length > 1 && rows[0].rate > 0 ? `<p class="soft small">${esc(rows[0].k)} is working best for you so far. Lean into it!</p>` : ""}`;
}

function sparkline() {
  const m = [...state.moods].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  if (m.length < 2) return `<p class="muted small">Check in on the Today tab to see your mood trend.</p>`;
  const W = 300, H = 50, step = W / (m.length - 1);
  const pts = m.map((x, i) => `${i * step},${H - ((x.value - 1) / 4) * (H - 8) - 4}`).join(" ");
  const avg = m.reduce((s, x) => s + x.value, 0) / m.length;
  return `<svg viewBox="0 0 ${W} ${H}" class="spark"><polyline points="${pts}"/></svg>
    <p class="muted small">Average ${MOODS[Math.round(avg) - 1]} over the last ${m.length} check-ins.</p>`;
}

// Most common reasons on tough days (😩😕) and good days (🙂😄), last 60 days.
function moodReasons() {
  const since = addDays(today(), -60);
  const recent = state.moods.filter(m => m.date >= since);
  const top = list => {
    const c = {};
    for (const m of list) for (const r of m.reasons || []) c[r] = (c[r] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5);
  };
  const block = (title, rows, color) => rows.length ? `<h3>${title}</h3>${rows.map(([r, n]) => `<div class="hbar"><span class="hbar-lbl">${esc(r)}</span>
    <div class="bar"><span style="width:${(n / rows[0][1]) * 100}%;background:${color}"></span></div><span class="hbar-val">${n}</span></div>`).join("")}` : "";
  const tough = top(recent.filter(m => m.value <= 2)), good = top(recent.filter(m => m.value >= 4));
  const notes = recent.filter(m => m.note).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  if (!tough.length && !good.length && !notes.length) return `<p class="muted small">Pick a reason after tapping a face on Today, and the patterns show up here.</p>`;
  return block("What drags you down", tough, "#f87171") + block("What lifts you up", good, "#22c55e")
    + (notes.length ? `<h3>Recent notes</h3>${notes.map(m => `<p class="small">${MOODS[m.value - 1]} <span class="muted">${fmtDate(m.date)}</span> · ${esc(m.note)}</p>`).join("")}` : "");
}

export function renderStats(root) {
  const all = applied();
  const total = all.length;
  const interviews = state.applications.filter(a => reached(a, "Interview")).length;
  const offers = state.applications.filter(a => reached(a, "Offer")).length;
  const funnelMax = Math.max(1, ...STATUSES.map(s => state.applications.filter(a => a.status === s.id).length));
  const reviews = [...state.reviews].sort((a, b) => b.weekOf.localeCompare(a.weekOf));

  root.innerHTML = `
    <header class="page-head"><h1>Stats</h1></header>
    <div class="stat-row card">
      <div><b>${total}</b><span>applications</span></div>
      <div><b>${pct(all.filter(responded).length, total)}%</b><span>response rate</span></div>
      <div><b>${interviews}</b><span>interviews</span></div>
      <div><b>${offers}</b><span>offers</span></div>
    </div>

    <section class="card"><h2>Activity · last 6 months</h2>${heatmap(26)}</section>

    <section class="card"><h2>Pipeline</h2>
      ${STATUSES.map(s => { const n = state.applications.filter(a => a.status === s.id).length;
        return `<div class="hbar"><span class="hbar-lbl">${s.emoji} ${s.id}</span><div class="bar"><span style="width:${(n / funnelMax) * 100}%;background:${s.color}"></span></div><span class="hbar-val">${n}</span></div>`; }).join("")}
    </section>

    <section class="card"><h2>Last 8 weeks</h2>${weeklyChart()}</section>

    <section class="card"><h2>What's working</h2>
      <p class="muted small">Response rate = share of applications that heard back (screening, interview, offer or rejection).</p>
      ${rateTable("By source", groupRates("source"))}
      ${rateTable("By résumé version", groupRates("resumeVersion"))}
    </section>

    <section class="card"><h2>Mood</h2>${sparkline()}${moodReasons()}</section>

    <section class="card"><h2>Weekly reviews</h2>
      ${reviews.length ? reviews.map(r => `<details><summary>Week of ${fmtDate(r.weekOf)}${r.focus ? ` · 🎯 ${esc(r.focus)}` : ""}</summary>
        ${r.stats ? `<p class="small muted">${r.stats.apps} applications · ${r.stats.effort} effort · ${r.stats.wins} wins</p>` : ""}
        <p><b>Worked:</b> ${esc(r.worked) || "—"}</p><p><b>Didn't:</b> ${esc(r.didnt) || "—"}</p></details>`).join("")
        : `<p class="muted small">Reviews show up here. The prompt appears on Sundays and Mondays.</p>`}
    </section>`;
}

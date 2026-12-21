// Revise: the Holiday line. A daily ~5-minute game round (a bite-sized refresher, a mix of
// quick picks, fact-or-myth, put-in-order and match-the-pairs, then one scenario), plus a
// prioritised cheat sheet, drills (lightning round, pitch timer) and progress.
// Content lives in ../revise-content.js. Progress lives in state.revise.
import { state, save } from "../store.js";
import { REVISE as D } from "../revise-content.js";
import { XP } from "../content.js";
import { today, addDays, daysBetween, fmtDate, parse } from "../util.js";
import { award, finish as finishGamify } from "../gamify.js";
import { toast, confetti } from "../ui.js";
import { storyPane, storyClick, storyActive, storyUnfinished, afterStoryRender } from "./story.js";

const INT = [1, 2, 4, 7, 12, 20];            // days until next review, by box
const TRIP = ["2026-12-27", "2027-01-12"];   // holiday days shown as stops
const IV = "2027-01-19";                     // interview day
const ROUND_ITEMS = 7;
const TOPIC = Object.fromEntries(D.topics.map(t => [t.id, t]));
const STUDIO = Object.fromEntries(D.studio.map(a => [a.id, a]));
const KIND = {
  mc: ["🎯", "Quick pick"], tf: ["🙅", "Fact or myth"], order: ["🧩", "Put in order"],
  match: ["🔗", "Match the pairs"], say: ["🎤", "Answer it"], scen: ["🗺️", "Scenario"],
};
const PRI = { 1: "Must know for NETS", 2: "Good to know", 3: "Bonus" };

// UI state that survives re-renders while the app is open.
const ui = { A: null, pane: "today", R: null, done: null, q: "", open: "", flash: null, root: null, L: null, pt: null, t0: 0 };

const S = () => state.revise;
const rounds = () => Object.values(S().days).reduce((a, b) => a + b, 0);
const pick = arr => arr[(Math.random() * arr.length) | 0];
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
// A shuffle that never leaves the list in its original order (so "put in order" is never pre-solved).
function scramble(n) { const idx = [...Array(n).keys()]; if (n < 2) return idx; let s; do s = shuffle(idx); while (s.every((v, i) => v === i)); return s; }

function streak() {
  let n = 0, d = today();
  if (!S().days[d]) d = addDays(d, -1);
  while (S().days[d]) { n++; d = addDays(d, -1); }
  return n;
}
const mastery = t => {
  const its = D.items.filter(i => i.t === t);
  return its.length ? its.reduce((a, i) => a + Math.min(4, (S().c[i.id] || { b: 0 }).b), 0) / (its.length * 4) : 0;
};

// ---------- the holiday line ----------
function line() {
  const t = today(), stops = [];
  for (let d = TRIP[0]; d <= TRIP[1]; d = addDays(d, 1)) stops.push(d);
  const n = stops.length + 1, idx = stops.indexOf(t);
  const reach = idx >= 0 ? idx : t > TRIP[1] ? stops.length : -1;
  const pct = reach < 0 ? 0 : (reach / (n - 1)) * 100;
  const lab = d => (d === TRIP[0] || d === t || parse(d).getDate() === 1 ? fmtDate(d) : "");
  const lit = stops.filter(d => S().days[d]).length;
  let note;
  if (t < TRIP[0]) note = "Boarding Sun 27 Dec. Rounds before then are a warm-up, and they still count.";
  else if (t <= TRIP[1]) note = S().days[t] ? `Today's stop is lit. ${lit} of ${stops.length} so far. Go enjoy the trip.` : "One round lights today's stop. Missed a day? The deck just catches you up.";
  else if (t < IV) note = `Welcome back. ${lit} holiday stops lit. Keep a round a day going.`;
  else note = "Interview day. You've done the work. Go have a great conversation.";
  const left = Math.max(0, daysBetween(t, IV));
  return `<section class="card hl-card">
    <div class="row-between"><div><h1 class="hl-title">Holiday line</h1><span class="small muted">${note}</span></div>
      <div class="hl-count"><b>${left}</b><span class="small muted">${left === 1 ? "day" : "days"} to go</span></div></div>
    <div class="hl" style="--n:${n}" role="img" aria-label="Holiday line, ${lit} of ${stops.length} stops lit">
      <div class="hl-tr"><i style="width:${pct}%"></i></div>
      ${stops.map(d => `<div class="hs${S().days[d] ? " done" : ""}${d === t ? " now" : ""}"><b></b><span>${lab(d)}</span></div>`).join("")}
      <div class="hs end${t === IV ? " now" : ""}"><b></b><span>19 Jan</span></div>
    </div>
    <div class="row small muted"><span>🔥 ${streak()} day streak</span><span>· ${rounds()} round${rounds() === 1 ? "" : "s"}</span>${S().best ? `<span>· ⚡ best ${S().best}</span>` : ""}</div>
  </section>`;
}

// ---------- building a round ----------
function pickItems() {
  const t = today(), c = S().c;
  const score = i => (TOPIC[i.t].pri * 10) - (TOPIC[i.t].w ? 3 : 0);
  const due = D.items.filter(i => c[i.id] && c[i.id].due <= t).sort((a, b) => (c[a.id].b - c[b.id].b) || (score(a) - score(b)));
  const fresh = D.items.filter(i => !c[i.id]).sort((a, b) => score(a) - score(b));
  const out = due.slice(0, 4);
  // New items: walk the priority order, but keep the mix of game types varied.
  const used = k => out.filter(i => i.k === k).length;
  for (const i of fresh) {
    if (out.length >= ROUND_ITEMS) break;
    if (used(i.k) >= (i.k === "say" ? 1 : i.k === "mc" ? 3 : 2)) continue;
    out.push(i);
  }
  for (const i of [...due.slice(4), ...fresh]) { if (out.length >= ROUND_ITEMS) break; if (!out.includes(i)) out.push(i); }
  return shuffle(out);
}
const pickBite = () => [...D.topics].sort((a, b) => ((S().tv[a.id] || 0) - (S().tv[b.id] || 0)) || (a.pri - b.pri) || ((b.w || 0) - (a.w || 0)))[0];
const pickScen = () => D.scen.find(s => !S().sc[s.id]) || [...D.scen].sort((a, b) => ((S().sc[a.id] || "") < (S().sc[b.id] || "") ? -1 : 1))[0];

function step(item) {
  const s = { k: item.k, id: item.id, it: item, err: 0, over: false };
  if (item.k === "mc") s.perm = shuffle([...item.o.keys()]);
  if (item.k === "order") { s.pool = scramble(item.o.length); s.got = 0; }
  if (item.k === "match") { s.right = scramble(item.o.length); s.locked = []; s.sel = -1; }
  return s;
}
function startRound() {
  const items = pickItems(), sc = pickScen();
  ui.done = null;
  ui.R = {
    steps: [{ k: "bite", topic: pickBite() }, ...items.map(step), { k: "scen", id: sc.id, it: sc, perm: shuffle([...sc.o.keys()]), over: false, err: 0 }],
    i: 0, combo: 0, best: 0, right: 0, total: 0, missed: [], requeued: {},
  };
}

// ---------- grading ----------
function settle(s, grade) {
  const R = ui.R;
  s.over = true; s.grade = grade;
  R.total++;
  if (grade === 2) {
    R.right++; R.combo++; R.best = Math.max(R.best, R.combo);
    s.cheer = R.combo >= 3 ? `${pick(D.cheers)} 🔥 ×${R.combo}` : pick(D.cheers);
    if (R.combo === 3 || R.combo === 6) confetti();
  } else {
    R.combo = 0; s.cheer = pick(D.oops);
    R.missed.push(s.it.t || "");
  }
  if (s.k === "scen") { S().sc[s.id] = today(); return; }
  // spaced repetition
  const t = today(), c = S().c[s.id] || { b: 0, n: 0, ok: 0 };
  c.n++;
  if (grade === 2) { c.ok++; c.due = addDays(t, INT[c.b]); c.b = Math.min(5, c.b + 1); }
  else if (grade === 1) c.due = addDays(t, 1);
  else {
    c.b = 0; c.due = addDays(t, 1);
    if (!R.requeued[s.id]) { R.requeued[s.id] = 1; R.steps.splice(R.steps.length - 1, 0, step(s.it)); }
  }
  S().c[s.id] = c;
}
const gradeByErrors = e => (e === 0 ? 2 : e <= 2 ? 1 : 0);

// ---------- rendering the round ----------
function chipFor(s) {
  const [e, l] = KIND[s.k], t = TOPIC[s.it.t];
  return `<div class="row-between rv-head"><span class="pill${t && t.pri === 1 ? " must" : ""}">${e} ${l}${t ? ` · ${t.t}` : ""}</span>${ui.R.combo >= 2 ? `<span class="rv-combo">🔥 ×${ui.R.combo}</span>` : ""}</div>`;
}
function feedback(s, why) {
  return `<div class="rv-fb ${s.grade === 2 ? "good" : "bad"}"><b>${s.cheer}</b> ${why}</div>
    <button class="btn primary big" data-act="next">Next ➜</button>`;
}
function stepHtml(s) {
  if (s.k === "bite") {
    const t = s.topic;
    return `<section class="card rv-card rv-bite"><span class="pill${t.pri === 1 ? " must" : ""}">📌 Today's bite · ${PRI[t.pri]}</span>
      <div class="rv-emoji">${t.e}</div><h2 class="rv-q">${t.t}</h2>
      <p class="rv-key">${t.k}</p><p class="rv-nets">🇸🇬 ${t.n}</p>
      <ul class="rv-pts">${t.p.slice(0, 3).map(x => `<li>${x}</li>`).join("")}</ul>
      <button class="btn primary big" data-act="next">Got it, let's play ➜</button></section>`;
  }
  const it = s.it;
  let body = "";
  if (s.k === "mc" || s.k === "scen") {
    body = `<h2 class="rv-q">${it.q}</h2><div class="rv-opts">${s.perm.map(o => {
      const cls = !s.over ? "" : o === it.a ? " right" : o === s.chose ? " wrong" : " dim";
      return `<button class="rv-opt${cls}" data-opt="${o}"${s.over ? " disabled" : ""}>${it.o[o]}</button>`;
    }).join("")}</div>`;
    if (s.over) body += s.k === "scen"
      ? `<div class="rv-fb ${s.grade === 2 ? "good" : "bad"}"><b>${s.cheer}</b> A strong answer:<ul>${it.s.map(x => `<li>${x}</li>`).join("")}</ul></div><button class="btn primary big" data-act="next">Finish the round 🏁</button>`
      : feedback(s, it.y);
  } else if (s.k === "tf") {
    body = `<h2 class="rv-q rv-claim">“${it.q}”</h2><div class="rv-tf">
      <button class="rv-opt big${s.over ? (it.a ? " right" : s.chose === true ? " wrong" : " dim") : ""}" data-tf="1"${s.over ? " disabled" : ""}>✅ Fact</button>
      <button class="rv-opt big${s.over ? (!it.a ? " right" : s.chose === false ? " wrong" : " dim") : ""}" data-tf="0"${s.over ? " disabled" : ""}>🙅 Myth</button></div>`;
    if (s.over) body += feedback(s, it.y);
  } else if (s.k === "order") {
    body = `<h2 class="rv-q">${it.q}</h2><p class="small muted">Tap them in order. ${s.err ? `Slips: ${s.err}` : ""}</p>
      <ol class="rv-slots">${it.o.map((x, i) => `<li class="${i < s.got ? "on" : ""}">${i < s.got ? x : "&nbsp;"}</li>`).join("")}</ol>
      <div class="rv-pool">${s.pool.filter(i => i >= s.got).map(i => `<button class="rv-tile" data-ord="${i}">${it.o[i]}</button>`).join("")}</div>`;
    if (s.over) body += feedback(s, it.y);
  } else if (s.k === "match") {
    body = `<h2 class="rv-q">${it.q}</h2><p class="small muted">Tap one on the left, then its partner. ${s.err ? `Slips: ${s.err}` : ""}</p>
      <div class="rv-match"><div>${it.o.map((p, i) => `<button class="rv-tile${s.locked.includes(i) ? ` lock c${s.locked.indexOf(i) % 4}` : s.sel === i ? " sel" : ""}" data-ml="${i}"${s.locked.includes(i) || s.over ? " disabled" : ""}>${p[0]}</button>`).join("")}</div>
      <div>${s.right.map(i => `<button class="rv-tile${s.locked.includes(i) ? ` lock c${s.locked.indexOf(i) % 4}` : ""}" data-mr="${i}"${s.locked.includes(i) || s.over ? " disabled" : ""}>${it.o[i][1]}</button>`).join("")}</div></div>`;
    if (s.over) body += feedback(s, `${it.y}<ul class="rv-why">${it.o.map(p => `<li><b>${p[0]} ↔ ${p[1]}</b>${p[2] ? `<br><span class="small">${p[2]}</span>` : ""}</li>`).join("")}</ul>`);
  } else if (s.k === "say") {
    body = answerBody(STUDIO[it.a], s, true);
  }
  return `<section class="card rv-card">${chipFor(s)}${body}</section>`;
}
function track() {
  const R = ui.R, pct = (R.i / (R.steps.length - 1)) * 100;
  return `<div class="rv-track" aria-hidden="true"><div class="rv-rail"><i style="width:${pct}%"></i><span class="rv-train" style="left:${pct}%">🚆</span></div>
    <span class="rv-score">${R.right}/${R.total}</span></div>`;
}
function todayPane() {
  if (ui.done) {
    const d = ui.done, miss = [...new Set(d.missed)].filter(Boolean).map(id => TOPIC[id]).slice(0, 3);
    return `<section class="card rv-card center rv-end">
      <div class="rv-stars">${"★".repeat(d.stars)}<span>${"★".repeat(3 - d.stars)}</span></div>
      <h2 class="rv-q">${d.quip}</h2>
      <div class="rv-kp"><div><b>${d.right}/${d.total}</b><span>right</span></div><div><b>🔥${d.best}</b><span>best combo</span></div><div><b>+${d.xp}</b><span>XP</span></div></div>
      ${miss.length ? `<p class="small muted">Worth a quick look:</p><div class="chips" style="justify-content:center">${miss.map(t => `<button class="chip" data-topic="${t.id}">${t.e} ${t.t}</button>`).join("")}</div>` : `<p class="muted">A clean sheet. Wilson Tan should be nervous.</p>`}
      <div class="row" style="justify-content:center"><button class="btn" data-act="start">Play another round</button><button class="btn" data-act="lightning">⚡ Lightning round</button></div></section>`;
  }
  if (!ui.R) {
    const done = S().days[today()] || 0, items = pickItems();
    const mix = Object.entries(items.reduce((m, i) => (m[i.k] = (m[i.k] || 0) + 1, m), {}));
    const must = items.filter(i => TOPIC[i.t].pri === 1).length;
    return `<section class="card rv-card rv-start">
      <h2 class="rv-q">${done ? "Today's stop is lit 🎉 Another lap?" : "Today's round · about 5 minutes"}</h2>
      <div class="rv-mix">${mix.map(([k, n]) => `<span class="rv-mixi"><b>${KIND[k][0]}</b>${KIND[k][1]}<em>×${n}</em></span>`).join("")}<span class="rv-mixi"><b>🗺️</b>Scenario<em>×1</em></span></div>
      <p class="muted small">${must} of ${items.length} are must-knows for NETS. Streak right answers for a 🔥 combo.</p>
      <button class="btn primary big" data-act="start">${done ? "Play another round" : "Start today's round"} ➜</button>
    </section>`;
  }
  return track() + stepHtml(ui.R.steps[ui.R.i]);
}

function next() {
  const R = ui.R, s = R.steps[R.i];
  if (s.k === "bite") S().tv[s.topic.id] = (S().tv[s.topic.id] || 0) + 1;
  R.i++;
  if (R.i >= R.steps.length) return endRound();
  save();
}
function endRound() {
  const R = ui.R, t = today(), first = !S().days[t];
  S().days[t] = (S().days[t] || 0) + 1;
  const ratio = R.total ? R.right / R.total : 0;
  const stars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
  const xp = (first ? XP.revise : Math.round(XP.revise / 2)) + (stars === 3 ? 5 : 0);
  ui.done = { right: R.right, total: R.total, best: R.best, stars, xp, missed: R.missed, quip: pick(D.quips) };
  ui.R = null;
  award(xp, first ? "Revision round, stop lit 🚆" : "Bonus revision round");
  confetti(stars === 3);
  finishGamify();
}

// ---------- lightning round (Drills) ----------
const LPOOL = D.items.filter(i => i.k === "mc" || i.k === "tf");
function startLightning() { ui.pane = "drill"; ui.L = { q: shuffle(LPOOL), i: 0, score: 0, left: 60, t0: Date.now(), lock: false }; ui.L.cur = step(ui.L.q[0]); }
function lightningHtml() {
  const L = ui.L;
  if (L.over) return `<section class="card rv-card center"><div class="rv-emoji">⚡</div><h2 class="rv-q">${L.score} in 60 seconds</h2>
    <p class="muted">${L.score >= (S().best || 0) && L.score ? "New personal best! 🎉" : `Your best is ${S().best || 0}.`}</p>
    <div class="row" style="justify-content:center"><button class="btn primary" data-act="lightning">Go again</button><button class="btn" data-act="lclose">Done</button></div></section>`;
  const s = L.cur, it = s.it;
  const opts = it.k === "tf"
    ? `<div class="rv-tf"><button class="rv-opt big" data-tf="1">✅ Fact</button><button class="rv-opt big" data-tf="0">🙅 Myth</button></div>`
    : `<div class="rv-opts">${s.perm.map(o => `<button class="rv-opt" data-opt="${o}">${it.o[o]}</button>`).join("")}</div>`;
  return `<div class="rv-light"><b id="lv-sec">${L.left}</b><span>⚡ ${L.score}</span></div>
    <section class="card rv-card">${it.k === "tf" ? `<h2 class="rv-q rv-claim">“${it.q}”</h2>` : `<h2 class="rv-q">${it.q}</h2>`}${opts}</section>`;
}
function lightningAnswer(ok, el) {
  const L = ui.L;
  if (L.lock) return;
  L.lock = true;
  el.classList.add(ok ? "right" : "wrong");
  if (ok) L.score++;
  else {
    const it = L.cur.it;
    const r = it.k === "tf" ? ui.root.querySelector(`[data-tf="${it.a ? 1 : 0}"]`) : ui.root.querySelector(`[data-opt="${it.a}"]`);
    r?.classList.add("right");
  }
  setTimeout(() => {
    if (!ui.L || ui.L.over) return;
    L.i = (L.i + 1) % L.q.length; if (L.i === 0) L.q = shuffle(LPOOL);
    L.cur = step(L.q[L.i]); L.lock = false; draw();
  }, ok ? 450 : 1100);
}
function lightningTick() {
  const L = ui.L;
  if (!L || L.over) return clearInterval(ui.lt);
  L.left = Math.max(0, 60 - Math.floor((Date.now() - L.t0) / 1000));
  const el = ui.root?.querySelector("#lv-sec");
  if (el) { el.textContent = L.left; el.classList.toggle("hurry", L.left <= 10); }
  if (L.left === 0) {
    L.over = true; clearInterval(ui.lt);
    if (L.score > (S().best || 0)) { S().best = L.score; confetti(true); }
    save();
  }
}

// ---------- cheat sheet ----------
function refPane() {
  const q = ui.q.toLowerCase().trim(), strip = s => s.replace(/<[^>]+>/g, "");
  const hit = t => !q || strip(`${t.t} ${t.k} ${t.n} ${t.p.join(" ")}`).toLowerCase().includes(q);
  const tile = t => {
    const m = Math.round(mastery(t.id) * 100), open = ui.open === t.id;
    return `<div class="rv-tilecard${open ? " open" : ""}${t.pri === 1 ? " must" : ""}" id="rf-${t.id}">
      <button class="rv-tilehead" data-open="${t.id}" aria-expanded="${open}"><span class="rv-emoji sm">${t.e}</span>
        <span class="grow"><b>${t.t}</b>${t.w ? ' <span class="rv-weak">weak spot</span>' : ""}<span class="rv-keyline">${t.k}</span></span>
        <span class="rv-ring" style="--p:${m}" title="${m}% solid"></span></button>
      ${open ? `<div class="rv-more"><p class="rv-nets">🇸🇬 ${t.n}</p><ul class="rv-pts">${t.p.map(x => `<li>${x}</li>`).join("")}</ul>
        <button class="btn" data-practice="${t.id}">🎯 Practise this topic</button></div>` : ""}</div>`;
  };
  const groups = [1, 2, 3].map(p => [p, D.topics.filter(t => t.pri === p && hit(t))]).filter(g => g[1].length);
  return `${q ? "" : `<section class="card rv-top5"><h2 class="rv-h">Walk in with these five lines</h2>
      <ol>${D.top5.map(([h, l]) => `<li><b>${h}</b><span>${l}</span></li>`).join("")}</ol></section>`}
    <input type="search" class="rv-search" placeholder="Search, e.g. holdout, aha, NETS" value="${q.replace(/"/g, "&quot;")}" aria-label="Search the cheat sheet">
    ${groups.length ? groups.map(([p, ts]) => `<h2 class="section-title">${p === 1 ? "🎯 " : p === 2 ? "👍 " : "✨ "}${PRI[p]} <span class="small muted">${ts.length}</span></h2>${ts.map(tile).join("")}`).join("")
      : `<p class="empty">Nothing matches that. Try “holdout”, “aha” or “NETS”.</p>`}`;
}
// A mini round on one topic, from the cheat sheet.
function practise(tid) {
  const its = shuffle(D.items.filter(i => i.t === tid && i.k !== "say")).slice(0, 4);
  if (!its.length) return toast("No questions for this one yet.");
  ui.pane = "today"; ui.done = null;
  const sc = pickScen();
  ui.R = { steps: [{ k: "bite", topic: TOPIC[tid] }, ...its.map(step), { k: "scen", id: sc.id, it: sc, perm: shuffle([...sc.o.keys()]), over: false, err: 0 }], i: 0, combo: 0, best: 0, right: 0, total: 0, missed: [], requeued: {} };
}

// ---------- answer studio ----------
// st: { phase: 0 answer out loud, 1 tick points, 2 compare; ticks: [] }
function answerBody(a, st, inRound) {
  st.ticks ||= []; st.phase ||= 0;
  const tag = a.kind === "gap"
    ? `<p class="rv-bridge">🌉 <b>Bridge it, don't claim it.</b> Say what you did that's closest, then how you'd do it here. Closest to: ${a.from}</p>`
    : `<p class="rv-bridge">📖 <b>From your experience:</b> ${a.from}</p>`;
  let h = `<h2 class="rv-q">“${a.q}”</h2>${tag}`;
  if (st.phase === 0) return h + `<p class="muted">Answer out loud first, about 60 to 90 seconds. Then check yourself against the key points.</p>
    <button class="btn primary big" data-act="sa-ready">I've answered ➜ check my points</button>`;
  if (st.phase === 1) return h + `<p class="small muted">Tap every point you actually covered. Be honest, no one's watching. 😄</p>
    <div class="rv-ticks">${a.pts.map((p, i) => `<button class="rv-tick${st.ticks.includes(i) ? " on" : ""}" data-tick="${i}" aria-pressed="${st.ticks.includes(i)}">${st.ticks.includes(i) ? "✅" : "⬜"} ${p}</button>`).join("")}</div>
    <button class="btn primary big" data-act="sa-check">Show the model answer ➜</button>`;
  const n = st.ticks.length, tot = a.pts.length, miss = a.pts.filter((_, i) => !st.ticks.includes(i));
  const verdict = n / tot >= 0.8 ? "Strong answer! 🎉" : n / tot >= 0.5 ? "Solid base. Add the missing beats." : "Good start. Borrow from the model below.";
  return h + `<div class="rv-fb ${n / tot >= 0.8 ? "good" : "bad"}"><b>${n}/${tot} key points · ${verdict}</b>
      ${miss.length ? `<div class="small">Missed: ${miss.join(" · ")}</div>` : ""}</div>
    <div class="rv-model"><span class="pill">💬 Model answer</span><p>${a.m}</p></div>
    <div class="rv-nums">${a.num.map(x => `<span class="chip">🔢 ${x}</span>`).join("")}</div>
    <p class="small muted">💡 ${a.tip}</p>
    ${inRound ? `<button class="btn primary big" data-act="next">Next ➜</button>`
      : `<div class="row"><button class="btn" data-act="sa-again">Try it again</button><button class="btn primary" data-act="sa-back">All questions</button></div>`}`;
}
function studioList() {
  const row = a => { const b = (S().as || {})[a.id]; return `<button class="rv-qrow" data-studio="${a.id}"><span class="grow">${a.q}<span class="small muted">${a.from}</span></span>
    <b class="rv-best">${b === undefined ? "New" : `${b}/${a.pts.length}`}</b></button>`; };
  return `<section class="card"><h2 class="rv-h">🎙️ Answer studio</h2>
    <p class="small muted">Answer out loud, tick the key points you hit, then compare with a model answer and the numbers to quote.</p>
    <h3 class="rv-sub">📖 From your experience</h3>${D.studio.filter(a => a.kind === "story").map(row).join("")}
    <h3 class="rv-sub">🌉 Bridge the gap <span class="small muted">scope you haven't owned yet</span></h3>${D.studio.filter(a => a.kind === "gap").map(row).join("")}</section>`;
}

// ---------- drills ----------
function drillPane() {
  if (ui.L) return lightningHtml();
  if (ui.A) return `<section class="card rv-card">${answerBody(STUDIO[ui.A.id], ui.A, false)}</section>`;
  return `<section class="card rv-card center rv-lcard"><div class="rv-emoji">⚡</div><h2 class="rv-q">Lightning round</h2>
      <p class="muted">60 seconds of quick picks and fact-or-myth. How many can you get?${S().best ? ` Your best: <b>${S().best}</b>.` : ""}</p>
      <button class="btn primary big" data-act="lightning">Go! ⚡</button></section>
    ${studioList()}
    <section class="card">
      <h2 class="rv-h">🎤 60-second pitch</h2>
      <p class="small muted">Say it out loud against the clock; the beats light up as you go. They're a sample shape: swap in your own lines.</p>
      <div class="row"><b class="rv-timer" id="rv-sec">60</b><button class="btn primary" data-act="timer">${ui.pt ? "Stop" : "Start"}</button>
        <span class="small muted">${S().said ? `Said out loud ${S().said}×` : "Not said yet"}</span></div>
      <ol class="rv-beats">${D.pitch.map(b => `<li data-s="${b[0]}"><em>${b[0]}s</em><span><b>${b[1]}</b><br><span class="small muted">${b[2]}</span></span></li>`).join("")}</ol>
    </section>
    <section class="card">
      <h2 class="rv-h">🙋 Questions to ask Wilson Tan</h2>
      <p class="small muted">Pick two. Each shows you think in North Stars and incrementality.</p>
      <ol class="rv-pts">${D.ask.map(a => `<li>${a}</li>`).join("")}</ol>
    </section>`;
}
function pitchTick() {
  const s = Math.min(60, Math.floor((Date.now() - ui.t0) / 1000));
  const sec = ui.root?.querySelector("#rv-sec");
  if (!sec) { clearInterval(ui.pt); ui.pt = null; return; }
  sec.textContent = 60 - s;
  const lis = [...ui.root.querySelectorAll(".rv-beats li")];
  lis.forEach((li, i) => li.classList.toggle("on", s >= +li.dataset.s && s < (lis[i + 1] ? +lis[i + 1].dataset.s : 61)));
  if (s >= 60) { clearInterval(ui.pt); ui.pt = null; S().said++; save(); toast("Time! Did you land the NETS line? 🎤"); confetti(); }
}

// ---------- progress ----------
function progPane() {
  const c = S().c, met = D.items.filter(i => c[i.id]).length, solid = D.items.filter(i => c[i.id] && c[i.id].b >= 3).length;
  const topics = [...D.topics].sort((a, b) => a.pri - b.pri);
  return `<div class="rv-kp wide">${[[`${met}/${D.items.length}`, "questions met"], [solid, "solid"], [rounds(), "rounds"], [S().best || 0, "⚡ best"]]
      .map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join("")}</div>
    <section class="card"><h2 class="rv-h">How solid each topic is</h2>
      <p class="small muted">A question levels up each time you nail it. Misses drop back and come round sooner. Must-knows first.</p>
      ${topics.map(t => { const p = Math.round(mastery(t.id) * 100); return `<button class="rv-mr" data-practice="${t.id}"><span class="small">${t.e} ${t.t}${t.pri === 1 ? " 🎯" : ""}</span><div class="bar"><span style="width:${p}%"></span></div><b class="small">${p}%</b></button>`; }).join("")}
    </section>
    <button class="btn danger" data-act="reset">Reset revision progress</button>`;
}

// ---------- render ----------
const PANES = [["story", "📖 Story"], ["today", "🚆 Today's round"], ["ref", "📌 Cheat sheet"], ["drill", "⚡ Drills"], ["prog", "📈 Progress"]];

function draw() { if (ui.root?.isConnected) renderRevise(ui.root); }

export function renderRevise(root) {
  ui.root = root;
  if (!ui.init) { ui.init = 1; if (storyUnfinished()) ui.pane = "story"; }
  const body = { story: storyPane, today: todayPane, ref: refPane, drill: drillPane, prog: progPane }[ui.pane]();
  const playing = ui.pane === "story" ? storyActive() : ui.pane === "today" ? !!ui.R : ui.pane === "drill" && ((ui.L && !ui.L.over) || !!ui.A);
  root.innerHTML = `${playing ? `<div class="rv-mini"><b>🚆 Holiday line</b><span class="small muted">${Math.max(0, daysBetween(today(), IV))} days to go · 🔥 ${streak()}</span></div>` : line()}
    <div class="chips scroll rv-tabs" role="tablist">${PANES.map(([k, l]) => `<button class="chip big${ui.pane === k ? " on" : ""}" data-pane="${k}" role="tab" aria-selected="${ui.pane === k}">${l}</button>`).join("")}</div>
    <div class="rv-pane">${body}</div>`;

  if (ui.pane === "story") afterStoryRender();
  if (ui.flash) { root.querySelector(ui.flash)?.classList.add("shake"); ui.flash = null; }
  if (ui.scrollTo) { const el = root.querySelector(ui.scrollTo); ui.scrollTo = null; if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "start" })); }

  const search = root.querySelector(".rv-search");
  if (search) search.addEventListener("input", e => {
    ui.q = e.target.value; const pos = e.target.selectionStart;
    draw(); const s2 = root.querySelector(".rv-search"); s2.focus(); s2.setSelectionRange(pos, pos);
  });
  if (root.dataset.wired) return;
  root.dataset.wired = "1";
  root.addEventListener("story-redraw", draw);

  root.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.pane) { if (ui.L && !ui.L.over && d.pane !== "drill") { ui.L = null; clearInterval(ui.lt); } if (d.pane === "drill") ui.A = null; ui.pane = d.pane; return draw(); }
    if (ui.pane === "story") {
      const r = storyClick(d, b, root);
      if (r) { if (d.ftick === undefined && d.act !== "st-listen") ui.scrollTo = ".rv-tabs"; return r === "save" ? save() : draw(); }
    }
    if (d.topic) { ui.pane = "ref"; ui.q = ""; ui.open = d.topic; ui.scrollTo = `#rf-${d.topic}`; return draw(); }
    if (d.open) { ui.open = ui.open === d.open ? "" : d.open; return draw(); }
    if (d.practice) { practise(d.practice); ui.scrollTo = ".rv-tabs"; return draw(); }

    // lightning answers
    if (ui.L && !ui.L.over && ui.pane === "drill" && (d.opt !== undefined || d.tf !== undefined)) {
      const it = ui.L.cur.it;
      return lightningAnswer(d.tf !== undefined ? (d.tf === "1") === it.a : +d.opt === it.a, b);
    }

    const R = ui.R, s = R?.steps[R.i];
    if (s && !s.over) {
      if (d.opt !== undefined) { s.chose = +d.opt; settle(s, +d.opt === s.it.a ? 2 : 0); return save(); }
      if (d.tf !== undefined) { s.chose = d.tf === "1"; settle(s, s.chose === s.it.a ? 2 : 0); return save(); }
      if (d.ord !== undefined) {
        if (+d.ord === s.got) { s.got++; if (s.got === s.it.o.length) settle(s, gradeByErrors(s.err)); return s.over ? save() : draw(); }
        s.err++; ui.flash = `[data-ord="${d.ord}"]`; return draw();
      }
      if (d.ml !== undefined) { s.sel = +d.ml; return draw(); }
      if (d.mr !== undefined) {
        if (s.sel < 0) { ui.flash = `[data-mr="${d.mr}"]`; return draw(); }
        if (+d.mr === s.sel) { s.locked.push(s.sel); s.sel = -1; if (s.locked.length === s.it.o.length) settle(s, gradeByErrors(s.err)); return s.over ? save() : draw(); }
        s.err++; ui.flash = `[data-mr="${d.mr}"]`; return draw();
      }
      if (s.k === "say") {
        if (d.act === "sa-ready") { s.phase = 1; return draw(); }
        if (d.tick !== undefined) { const i = +d.tick; s.ticks = s.ticks.includes(i) ? s.ticks.filter(x => x !== i) : [...s.ticks, i]; return draw(); }
        if (d.act === "sa-check") {
          s.phase = 2; const a = STUDIO[s.it.a], r = s.ticks.length / a.pts.length;
          S().as ||= {}; S().as[a.id] = Math.max(S().as[a.id] || 0, s.ticks.length);
          settle(s, r >= 0.8 ? 2 : r >= 0.5 ? 1 : 0); return save();
        }
      }
    }
    // answer studio (Drills)
    if (d.studio) { ui.A = { id: d.studio, phase: 0, ticks: [] }; ui.scrollTo = ".rv-tabs"; return draw(); }
    if (ui.A && ui.pane === "drill") {
      if (d.act === "sa-ready") { ui.A.phase = 1; return draw(); }
      if (d.tick !== undefined) { const i = +d.tick, t = ui.A.ticks; ui.A.ticks = t.includes(i) ? t.filter(x => x !== i) : [...t, i]; return draw(); }
      if (d.act === "sa-check") {
        ui.A.phase = 2; const a = STUDIO[ui.A.id], n = ui.A.ticks.length;
        S().as ||= {}; const first = S().as[a.id] === undefined; S().as[a.id] = Math.max(S().as[a.id] || 0, n);
        if (n / a.pts.length >= 0.8) confetti();
        if (first) award(5, "Answer practised 🎙️"); return save();
      }
      if (d.act === "sa-again") { ui.A = { id: ui.A.id, phase: 0, ticks: [] }; return draw(); }
      if (d.act === "sa-back") { ui.A = null; ui.scrollTo = ".rv-tabs"; return draw(); }
    }
    switch (d.act) {
      case "start": startRound(); ui.scrollTo = ".rv-tabs"; return draw();
      case "next": return next();
      case "lightning": clearInterval(ui.lt); startLightning(); ui.lt = setInterval(lightningTick, 250); ui.scrollTo = ".rv-tabs"; return draw();
      case "lclose": ui.L = null; return draw();
      case "timer":
        if (ui.pt) { clearInterval(ui.pt); ui.pt = null; b.textContent = "Start"; return; }
        ui.t0 = Date.now(); ui.pt = setInterval(pitchTick, 250); pitchTick(); b.textContent = "Stop"; return;
      case "reset":
        if (d.armed) { state.revise = { c: {}, days: {}, sc: {}, tv: {}, said: 0, best: 0, as: {}, st: S().st }; ui.R = null; ui.done = null; save(); toast("Fresh start. The line is clear."); }
        else { d.armed = 1; b.textContent = "Tap again to wipe revision progress"; }
    }
  });
}

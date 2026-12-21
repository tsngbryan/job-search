// Revise: the Holiday line. A daily ~5-minute round (one refresher, a short stack of
// spaced-repetition cards, one interview scenario), plus refreshers, drills and progress.
// Content lives in ../revise-content.js. Progress lives in state.revise.
import { state, save } from "../store.js";
import { REVISE as D } from "../revise-content.js";
import { XP } from "../content.js";
import { today, addDays, daysBetween, fmtDate, parse } from "../util.js";
import { award, finish as finishGamify } from "../gamify.js";
import { toast, confetti } from "../ui.js";

const INT = [1, 2, 4, 7, 12, 20];            // days until next review, by box
const TRIP = ["2026-12-27", "2027-01-12"];   // holiday days shown as stops
const IV = "2027-01-19";                     // interview day
const TOPIC = Object.fromEntries(D.topics.map(t => [t.id, t]));
const byId = Object.fromEntries(D.cards.map(c => [c[0], c]));
const order = D.cards.map(c => c[0]);

// UI state that survives re-renders while the app is open.
const ui = { pane: "today", R: null, q: "", openTopic: "", timer: null, t0: 0 };

const S = () => state.revise;
const rounds = () => Object.values(S().days).reduce((a, b) => a + b, 0);

function streak() {
  let n = 0, d = today();
  if (!S().days[d]) d = addDays(d, -1);
  while (S().days[d]) { n++; d = addDays(d, -1); }
  return n;
}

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
  if (t < TRIP[0]) note = "Boarding Sun 27 Dec. Rounds before then are a warm-up, and they still count toward your cards.";
  else if (t <= TRIP[1]) note = S().days[t] ? `Today's stop is lit. ${lit} of ${stops.length} so far. Go enjoy the trip.` : "One round lights today's stop. Missed a day? No problem: the deck just catches you up.";
  else if (t < IV) note = `Welcome back. ${lit} holiday stops lit. Keep a round a day going while you do your stories and mocks.`;
  else note = "Interview day. You've done the work. One light round at most, then go have a great conversation.";
  const left = Math.max(0, daysBetween(t, IV));
  return `<section class="card hl-card">
    <div class="row-between"><div><h1 class="hl-title">Holiday line</h1><span class="small muted">Five minutes a day keeps the playbook warm.</span></div>
      <div class="hl-count"><b>${left}</b><span class="small muted">${left === 1 ? "day" : "days"} to Wilson Tan</span></div></div>
    <div class="hl" style="--n:${n}" role="img" aria-label="Holiday line, ${lit} of ${stops.length} stops lit">
      <div class="hl-tr"><i style="width:${pct}%"></i></div>
      ${stops.map(d => `<div class="hs${S().days[d] ? " done" : ""}${d === t ? " now" : ""}"><b></b><span>${lab(d)}</span></div>`).join("")}
      <div class="hs end${t === IV ? " now" : ""}"><b></b><span>19 Jan</span></div>
    </div>
    <p class="small muted hl-note">${note}</p>
    <div class="row small muted"><span>🔥 ${streak()} day streak</span><span>· ${rounds()} round${rounds() === 1 ? "" : "s"}</span></div>
  </section>`;
}

// ---------- the daily round ----------
function buildRound() {
  const t = today(), c = S().c;
  const due = order.filter(id => c[id] && c[id].due <= t)
    .sort((a, b) => (c[a].b - c[b].b) || (byId[b][4] - byId[a][4]) || (c[a].due < c[b].due ? -1 : 1));
  const newer = order.filter(id => !c[id]).sort((a, b) => byId[b][4] - byId[a][4]);
  const pick = due.slice(0, 8);
  pick.push(...newer.slice(0, Math.max(3, 8 - pick.length)));
  return pick.slice(0, 10);
}
const pickTopic = () => [...D.topics].sort((a, b) => ((S().tv[a.id] || 0) - (S().tv[b.id] || 0)) || ((b.w || 0) - (a.w || 0)))[0];
const pickScen = () => D.scen.find(s => !S().sc[s.id]) || [...D.scen].sort((a, b) => ((S().sc[a.id] || "") < (S().sc[b.id] || "") ? -1 : 1))[0];

function startRound() {
  ui.R = { steps: [{ k: "tip", topic: pickTopic() }, ...buildRound().map(id => ({ k: "card", id })), { k: "scen", s: pickScen() }], i: 0, open: false, requeued: {} };
}

const points = t => `<p class="rv-key">${t.k}</p><ul class="rv-pts">${t.p.map(x => `<li>${x}</li>`).join("")}</ul>`;

function todayPane() {
  const R = ui.R;
  if (!R) {
    const done = S().days[today()] || 0, met = order.filter(id => S().c[id]).length;
    return `<section class="card rv-card">
      <span class="pill">${buildRound().length} cards ready · ${met} of ${order.length} met</span>
      <h2 class="rv-q">${done ? "Today's stop is lit. Fancy one more lap?" : "Today's round, about five minutes"}</h2>
      <p class="muted">One refresher, a short stack of cards, and one interview scenario. Weak spots come first: counter-metrics, aha moments, cold start, Referral, guardrails and holdouts.</p>
      <button class="btn primary big" data-act="start">${done ? "Start another round" : "Start today's round"}</button>
      <p class="small muted">Tip: say each answer out loud before you flip. It sticks better, and it's interview practice.</p>
    </section>`;
  }
  const s = R.steps[R.i];
  const bar = `<div class="rv-steps" aria-hidden="true">${R.steps.map((_, i) => `<i class="${i < R.i ? "on" : i === R.i ? "cur" : ""}"></i>`).join("")}</div>`;
  if (s.k === "tip") return `${bar}<section class="card rv-card"><span class="pill${s.topic.w ? " weak" : ""}">Refresher · ${s.topic.g}</span>
    <h2 class="rv-q">${s.topic.t}</h2>${points(s.topic)}
    <button class="btn primary big" data-act="next">Got it, on to the cards</button></section>`;
  if (s.k === "card") {
    const c = byId[s.id], t = TOPIC[c[1]];
    return `${bar}<section class="card rv-card"><span class="pill${c[4] ? " weak" : ""}">${c[4] ? "Weak spot · " : ""}${t.t}${S().c[c[0]] ? "" : " · new"}</span>
      <h2 class="rv-q">${c[2]}</h2>
      ${R.open ? `<div class="rv-ans">${c[3]}</div><button class="link" data-topic="${c[1]}">Need the full refresher?</button>
        <div class="rv-rate"><button class="btn miss" data-rate="0">Missed it</button><button class="btn" data-rate="1">Shaky</button><button class="btn ok" data-rate="2">Nailed it</button></div>`
        : `<button class="btn primary big" data-act="flip">Show answer</button>`}</section>`;
  }
  return `${bar}<section class="card rv-card"><span class="pill">Scenario · think for a minute</span><h2 class="rv-q">${s.s.q}</h2>
    ${R.open ? `<div class="rv-ans"><ul>${s.s.a.map(x => `<li>${x}</li>`).join("")}</ul></div><button class="btn primary big" data-act="next">Finish the round</button>`
      : `<p class="muted">Answer it in your head or out loud first, then compare.</p><button class="btn primary big" data-act="flip">Compare with a strong answer</button>`}</section>`;
}

function rate(id, r) {
  const t = today(), R = ui.R, c = S().c[id] || { b: 0, n: 0, ok: 0 };
  c.n++;
  if (r === 2) { c.ok++; c.due = addDays(t, INT[c.b]); c.b = Math.min(5, c.b + 1); }
  else if (r === 1) c.due = addDays(t, 1);
  else {
    c.b = 0; c.due = addDays(t, 1);
    if (!R.requeued[id]) { R.requeued[id] = 1; R.steps.splice(R.steps.length - 1, 0, { k: "card", id }); }
  }
  S().c[id] = c;
  R.i++; R.open = false;
  save();
}

function next() {
  const R = ui.R, s = R.steps[R.i];
  if (s.k === "tip") S().tv[s.topic.id] = (S().tv[s.topic.id] || 0) + 1;
  if (s.k === "scen") S().sc[s.s.id] = today();
  R.i++; R.open = false;
  if (R.i >= R.steps.length) return endRound();
  save();
}

function endRound() {
  const t = today(), first = !S().days[t];
  S().days[t] = (S().days[t] || 0) + 1;
  const n = ui.R.steps.filter(s => s.k === "card").length;
  ui.R = null; ui.done = { n, q: D.quips[rounds() % D.quips.length] };
  award(first ? XP.revise : Math.round(XP.revise / 2), first ? "Revision round, stop lit 🚆" : "Bonus revision round");
  confetti();
  finishGamify();
}

// ---------- refreshers ----------
function refPane() {
  const q = ui.q.toLowerCase().trim(), strip = s => s.replace(/<[^>]+>/g, "");
  const list = D.topics.filter(t => !q || strip(`${t.t} ${t.k} ${t.p.join(" ")}`).toLowerCase().includes(q));
  return `<p class="small muted">The playbook in bite sizes. ⭐ marks your weak spots from the quizzes.</p>
    <input type="search" class="rv-search" placeholder="Search, e.g. holdout, aha, NETS" value="${q.replace(/"/g, "&quot;")}" aria-label="Search refreshers">
    <div class="rv-list">${list.length ? list.map(t => `<details class="card rv-ref" id="rf-${t.id}"${ui.openTopic === t.id ? " open" : ""}>
      <summary><b>${t.w ? "⭐ " : ""}${t.t}</b><span class="small muted">${t.g}</span></summary>${points(t)}</details>`).join("")
      : `<p class="empty">Nothing matches that. Try "holdout", "aha" or "NETS".</p>`}</div>`;
}

// ---------- drills ----------
function drillPane() {
  return `<section class="card">
      <h2 class="rv-h">60-second pitch</h2>
      <p class="small muted">Say it out loud against the clock. The beats light up as you go. They're a sample shape: swap in your own lines and numbers.</p>
      <div class="row"><b class="rv-timer" id="rv-sec">60</b><button class="btn primary" data-act="timer">${ui.timer ? "Stop" : "Start 60 seconds"}</button>
        <span class="small muted">${S().said ? `Said out loud ${S().said}×` : "Not said out loud yet"}</span></div>
      <ol class="rv-beats">${D.pitch.map(b => `<li data-s="${b[0]}"><em>${b[0]}s</em><span><b>${b[1]}</b><br><span class="small muted">${b[2]}</span></span></li>`).join("")}</ol>
    </section>
    <section class="card">
      <h2 class="rv-h">Questions to ask Wilson Tan</h2>
      <p class="small muted">Pick two. Each shows you think in North Stars and incrementality.</p>
      <ol class="rv-pts">${D.ask.map(a => `<li>${a}</li>`).join("")}</ol>
    </section>
    <h2 class="section-title">All scenarios <span class="small muted">for a long flight</span></h2>
    ${D.scen.map(s => `<details class="card rv-ref"><summary><b>${s.q}</b><span class="small muted">${S().sc[s.id] ? "✓" : ""}</span></summary><ul class="rv-pts">${s.a.map(x => `<li>${x}</li>`).join("")}</ul></details>`).join("")}`;
}

function tick(root) {
  const s = Math.min(60, Math.floor((Date.now() - ui.t0) / 1000));
  const sec = root.querySelector("#rv-sec");
  if (!sec) { clearInterval(ui.timer); ui.timer = null; return; }
  sec.textContent = 60 - s;
  const lis = [...root.querySelectorAll(".rv-beats li")];
  lis.forEach((li, i) => li.classList.toggle("on", s >= +li.dataset.s && s < (lis[i + 1] ? +lis[i + 1].dataset.s : 61)));
  if (s >= 60) {
    clearInterval(ui.timer); ui.timer = null;
    S().said++; save();
    toast("Time! Did you land the NETS line? Nice. 🎤"); confetti();
  }
}

// ---------- progress ----------
function progPane() {
  const c = S().c, met = order.filter(id => c[id]).length, solid = order.filter(id => c[id] && c[id].b >= 3).length;
  return `<div class="stat-grid rv-kp">
      ${[[`${met}/${order.length}`, "cards met"], [solid, "cards solid"], [rounds(), "rounds done"], [`${Object.keys(S().sc).length}/${D.scen.length}`, "scenarios tried"]]
        .map(x => `<div class="card center"><b class="rv-big">${x[0]}</b><div class="small muted">${x[1]}</div></div>`).join("")}
    </div>
    <section class="card"><h2 class="rv-h">How solid each topic is</h2>
      <p class="small muted">A card climbs a level each time you nail it. Missed cards drop back and come round sooner.</p>
      ${D.topics.map(t => {
        const cs = D.cards.filter(k => k[1] === t.id);
        const p = cs.length ? Math.round(cs.reduce((a, k) => a + Math.min(4, (c[k[0]] || { b: 0 }).b), 0) / (cs.length * 4) * 100) : 0;
        return `<div class="rv-mr"><span class="small">${t.w ? "⭐ " : ""}${t.t}</span><div class="bar"><span style="width:${p}%"></span></div><b class="small">${p}%</b></div>`;
      }).join("")}
    </section>
    <button class="btn danger" data-act="reset">Reset revision progress</button>`;
}

// ---------- render ----------
const PANES = [["today", "Today's round"], ["ref", "Refreshers"], ["drill", "Drills"], ["prog", "Progress"]];

export function renderRevise(root) {
  const body = ui.done && ui.pane === "today"
    ? `<section class="card rv-card center"><div class="rv-big">✓</div><h2 class="rv-q">${ui.done.q}</h2>
        <p class="muted">${ui.done.n} cards, one refresher and one scenario. Today's stop is lit.</p>
        <div class="row" style="justify-content:center"><button class="btn" data-act="start">One more round</button><button class="btn" data-pane="ref">Browse refreshers</button></div></section>`
    : { today: todayPane, ref: refPane, drill: drillPane, prog: progPane }[ui.pane]();
  root.innerHTML = `${line()}
    <div class="chips scroll rv-tabs" role="tablist">${PANES.map(([k, l]) => `<button class="chip big${ui.pane === k ? " on" : ""}" data-pane="${k}" role="tab" aria-selected="${ui.pane === k}">${l}</button>`).join("")}</div>
    <div class="rv-pane">${body}</div>`;

  if (ui.openTopic) {
    const el = root.querySelector(`#rf-${ui.openTopic}`);
    ui.openTopic = "";
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
  }

  if (!root.dataset.wired) root.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.pane) { ui.pane = b.dataset.pane; ui.done = null; return renderRevise(root); }
    if (b.dataset.topic) { ui.pane = "ref"; ui.q = ""; ui.openTopic = b.dataset.topic; return renderRevise(root); }
    if (b.dataset.rate) return rate(ui.R.steps[ui.R.i].id, +b.dataset.rate);
    const act = b.dataset.act;
    if (act === "start") { ui.done = null; startRound(); renderRevise(root); root.querySelector(".rv-tabs")?.scrollIntoView({ block: "start" }); }
    else if (act === "flip") { ui.R.open = true; renderRevise(root); }
    else if (act === "next") next();
    else if (act === "timer") {
      if (ui.timer) { clearInterval(ui.timer); ui.timer = null; b.textContent = "Start 60 seconds"; return; }
      ui.t0 = Date.now(); ui.timer = setInterval(() => tick(root), 250); tick(root); b.textContent = "Stop";
    } else if (act === "reset") {
      if (b.dataset.armed) { state.revise = { c: {}, days: {}, sc: {}, tv: {}, said: 0 }; ui.R = null; ui.done = null; save(); toast("Fresh start. The line is clear."); }
      else { b.dataset.armed = 1; b.textContent = "Tap again to wipe card progress"; }
    }
  });
  root.dataset.wired = "1";
  const search = root.querySelector(".rv-search");
  if (search) search.addEventListener("input", e => {
    ui.q = e.target.value;
    const pos = e.target.selectionStart;
    renderRevise(root);
    const s2 = root.querySelector(".rv-search"); s2.focus(); s2.setSelectionRange(pos, pos);
  });
}

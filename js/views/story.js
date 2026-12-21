// Story mode: the rest of the playbook as bite-size episodes on a quest path, with
// "explain it to a friend" prompts, one-tap checks, collectible insight cards,
// a boss quiz per chapter, choose-your-path NETS cases and optional read-aloud.
// Content lives in ../story-content.js. Progress lives in state.revise.st.
import { state } from "../store.js";
import { STORY as D } from "../story-content.js";
import { REVISE } from "../revise-content.js";
import { today, fmtDate } from "../util.js";
import { award } from "../gamify.js";
import { confetti } from "../ui.js";

const EP = Object.fromEntries(D.episodes.map(e => [e.id, e]));
const CH = Object.fromEntries(D.chapters.map(c => [c.id, c]));
const CASE = Object.fromEntries(D.cases.map(c => [c.id, c]));
const ORDER = D.episodes.map(e => e.id);
const N = ORDER.length;
const SEASON = id => CH[EP[id].ch].s;
const XP_EP = 10, XP_BOSS = 20, XP_CASE = 10;
const RANK = { bad: 0, ok: 1, great: 2 };
const canSpeak = "speechSynthesis" in window;

// Player state while the app is open: P = episode, B = boss, K = case.
const ui = { P: null, B: null, K: null, spoken: "", timer: null };

const st = () => {
  const r = state.revise;
  r.st ||= {};
  const s = r.st;
  s.done ||= {}; s.boss ||= {}; s.cases ||= {}; s.cur ||= null; s.listen ??= false;
  return s;
};
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const strip = h => String(h).replace(/<[^>]+>/g, "");
const doneCount = () => ORDER.filter(id => st().done[id]).length;
const nextEp = () => ORDER.find(id => !st().done[id]);
// Episodes unlock one after another within each season; the two seasons run independently.
const unlocked = id => st().done[id] || id === ORDER.find(x => !st().done[x] && SEASON(x) === SEASON(id));
const chDone = ch => D.episodes.filter(e => e.ch === ch).every(e => st().done[e.id]);
export const storyActive = () => !!(ui.P || ui.B || ui.K);
// Story opens first while an episode is due (new chapters, or today's holiday review).
export const storyUnfinished = () => ORDER.some(id => !st().done[id] && (SEASON(id) === "new" || EP[id].due <= today()));

// ---------- visuals ----------
function visual(x) {
  if (x.flow) return `<div class="sv-flow">${x.flow.map((s, i) => `${i ? '<i aria-hidden="true">↓</i>' : ""}<span>${s}</span>`).join("")}</div>`;
  if (x.loop) return `<div class="sv-flow loop">${x.loop.map((s, i) => `${i ? '<i aria-hidden="true">↓</i>' : ""}<span>${s}</span>`).join("")}<i class="back" aria-hidden="true">↺ back to the start</i></div>`;
  if (x.cards) return `<div class="sv-cards${x.cards.length === 3 ? " three" : ""}">${x.cards.map(([e, t, l]) => `<div><b class="e">${e}</b><b>${t}</b>${l ? `<span>${l}</span>` : ""}</div>`).join("")}</div>`;
  if (x.vs) return `<div class="sv-vs"><div class="old"><small>Old belief</small>${x.vs[0]}</div><div class="new"><small>Now</small>${x.vs[1]}</div></div>`;
  if (x.big) return `<div class="sv-big"><b>${x.big[0]}</b><span>${x.big[1]}</span></div>`;
  if (x.bars) return `<div class="sv-bars">${x.bars.map(([l, v]) => `<div><span>${l}</span><div class="bar"><span style="width:${(v / x.max) * 100}%"></span></div><b>${v}${x.unit || ""}</b></div>`).join("")}</div>`;
  return "";
}
const visualText = x => (x.flow || x.loop || (x.cards || []).map(c => c.slice(1).join(", ")) || x.vs || x.big || (x.bars || []).map(b => `${b[0]} ${b[1]}${x.unit || ""}`)).join(". ");

function speak(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(strip(text));
  u.rate = 1.02;
  speechSynthesis.speak(u);
}

// ---------- the map ----------
function mapHtml() {
  const s = st(), t = today(), n = doneCount(), next = nextEp();
  const cur = s.cur && EP[s.cur.ep] && !s.done[s.cur.ep] ? s.cur : null;
  const todays = D.episodes.filter(e => !s.done[e.id] && e.due <= t);
  const newLeft = ORDER.some(id => !s.done[id] && SEASON(id) === "new");
  const k = Math.min(3, todays.length);
  const plan = !next ? `All ${N} episodes done. 🎉 Replay any, or try a case below.`
    : todays.length ? `On plan: ${k} episode${k === 1 ? "" : "s"} today, about ${k * 4} min.${todays.length > 3 ? ` ${todays.length - 3} more are waiting from earlier days; no stress, just keep going.` : ""} ${newLeft ? (t <= "2026-12-24" ? "Aim: chapters 4 to 7 by Thu 24 Dec." : "Finish chapters 4 to 7 first, then the holiday review.") : "Holiday review: one a day keeps it fresh."}`
    : SEASON(next) === "rev" ? `New chapters done. 🎉 Holiday review starts Sun 27 Dec, one episode a day. Start early if you like.`
    : `You're ahead of plan. Next up: ${EP[next].t}.`;
  const go = cur ? `▶ Continue: ${EP[cur.ep].t} (${cur.i + 1}/${EP[cur.ep].screens.length})` : next ? "▶ Today's 10 min" : "▶ Replay episode 1";
  const bosses = D.chapters.filter(c => s.boss[c.id] >= 4).length;
  const node = e => {
    const done = s.done[e.id], open = unlocked(e.id), isNext = open && !done;
    return `<button class="sm-node${done ? " done" : ""}${isNext ? " next" : ""}" data-ep="${e.id}"${open ? "" : " disabled"}>
      <b class="sm-dot">${done ? "✓" : open ? e.e : "🔒"}</b>
      <span class="grow"><b>${e.t}</b><span class="small muted">${done ? `Done ${fmtDate(done)}` : `≈4 min · plan: ${fmtDate(e.due)}`}</span></span></button>`;
  };
  const boss = c => {
    const ready = chDone(c.id), sc = s.boss[c.id];
    return `<button class="sm-node boss${sc >= 4 ? " done" : ""}" data-boss="${c.id}"${ready ? "" : " disabled"}>
      <b class="sm-dot">${sc >= 4 ? "🏆" : ready ? "👹" : "🔒"}</b>
      <span class="grow"><b>Chapter ${c.n} boss</b><span class="small muted">${sc !== undefined ? `Best ${sc}/5${sc >= 4 ? " · defeated" : " · 4 to win"}` : ready ? "5 questions · 4 to win" : "Finish the chapter to unlock"}</span></span></button>`;
  };
  return `<section class="card sm-hero">
      <div class="row-between"><div><h2 class="rv-h">📖 Story mode</h2><span class="small muted">The playbook in ${N} short episodes</span></div>
        <div class="sm-count"><b>${n}/${N}</b><span class="small muted">episodes</span></div></div>
      <div class="bar"><span style="width:${(n / N) * 100}%"></span></div>
      <p class="small">${plan}</p>
      <button class="btn primary big" data-act="st-go">${go}</button>
      <div class="row small muted"><span>🃏 ${n}/${N} cards</span><span>· 👹 ${bosses}/${D.chapters.length} bosses</span><span>· 🧭 ${Object.keys(s.cases).length}/3 cases</span>
        ${canSpeak ? `<button class="chip sm-listen${s.listen ? " on" : ""}" data-act="st-listen" aria-pressed="${s.listen}">🔊 Read aloud ${s.listen ? "on" : "off"}</button>` : ""}</div>
    </section>
    ${D.seasons.map(se => `<div class="sm-season"><h2 class="rv-h">${se.t}</h2><span class="small muted">${se.sub}</span></div>
      ${D.chapters.filter(c => c.s === se.id).map(c => `<h3 class="rv-sub">${c.e} Chapter ${c.n} · ${c.t}</h3><div class="sm-path">${D.episodes.filter(e => e.ch === c.id).map(node).join("")}${boss(c)}</div>`).join("")}`).join("")}
    <h3 class="rv-sub">🧭 Choose your path: NETS cases</h3>
    <p class="small muted">Make the calls and see where they lead. Practice scenarios; the numbers are made up.</p>
    <div class="sm-cases">${D.cases.map(k => { const g = s.cases[k.id]; return `<button class="sm-case" data-case="${k.id}"><b class="e">${k.e}</b><b>${k.t}</b><span class="small muted">${g ? { great: "🌟 Best outcome", ok: "👍 Decent outcome", bad: "🔁 Try another path" }[g] : "Not played"}</span></button>`; }).join("")}</div>
    <h3 class="rv-sub">🃏 Insight deck <span class="small muted">${n}/${N}</span></h3>
    <div class="sm-deck">${D.episodes.map(e => s.done[e.id]
      ? `<div class="sm-card"><b class="e">${e.card[0]}</b><b>${e.card[1]}</b><span>${e.card[2]}</span></div>`
      : `<div class="sm-card locked"><b class="e">❓</b><span>Finish “${e.t}”</span></div>`).join("")}</div>`;
}

// ---------- the episode player ----------
function openEp(id) {
  const s = st();
  const i = s.cur && s.cur.ep === id && !s.done[id] ? s.cur.i : 0;
  ui.P = { ep: id, i, phase: "screens", fr: { ticks: [], shown: false }, chose: null };
  if (!s.done[id]) s.cur = { ep: id, i };
}
const mark = P => { const s = st(); if (!s.done[P.ep]) s.cur = { ep: P.ep, i: P.i }; };
function playerHtml() {
  const P = ui.P, e = EP[P.ep], n = e.screens.length;
  const dots = `<div class="sm-dots">${e.screens.map((_, i) => `<i class="${P.phase !== "screens" || i < P.i ? "on" : i === P.i ? "cur" : ""}"></i>`).join("")}<i class="${P.phase === "friend" ? "cur" : ["check", "done"].includes(P.phase) ? "on" : ""}">🗣️</i><i class="${P.phase === "check" ? "cur" : P.phase === "done" ? "on" : ""}">✔</i></div>`;
  const head = `<div class="row-between sm-top"><button class="link" data-act="st-map">← Map</button><span class="small muted">Ch ${CH[e.ch].n} · ${e.t}</span>
    ${canSpeak && P.phase === "screens" ? `<button class="link" data-act="st-speak" aria-label="Read this screen aloud">🔊</button>` : "<span></span>"}</div>${dots}`;
  if (P.phase === "screens") {
    const sc = e.screens[P.i];
    return `${head}<section class="card sm-screen">
      ${P.i === 0 ? `<p class="sm-hook">🎯 <b>Why this matters for NETS:</b> ${e.hook}</p>` : ""}
      <h2 class="rv-q">${sc.h}</h2>${visual(sc.x)}<p>${sc.s}</p>
      ${sc.ws ? `<div class="sm-lens sm-ws"><b>🎯 Your weak spot</b><span>${sc.ws}</span></div>` : ""}
      ${sc.lens ? `<div class="sm-lens"><b>🦉 NETS lens</b><span>${sc.lens}</span></div>` : ""}
      <div class="sm-nav"><button class="btn" data-act="st-back"${P.i === 0 ? " disabled" : ""}>← Back</button><button class="btn primary" data-act="st-next">${P.i === n - 1 ? "Explain it ➜" : "Next ➜"}</button></div>
    </section>`;
  }
  if (P.phase === "friend") {
    const f = e.friend, F = P.fr;
    return `${head}<section class="card sm-screen">
      <span class="pill">🗣️ Explain it to a friend</span><h2 class="rv-q">${f.q}</h2>
      <p class="small muted">Say it out loud in plain words, no jargon. Under 60 seconds. It doubles as interview practice.</p>
      <div class="row"><b class="rv-timer" id="sm-sec">${F.left ?? 60}</b><button class="btn" data-act="st-timer">${ui.timer ? "Stop" : "Start 60s timer"}</button></div>
      ${F.said ? `<p class="small">A good explanation includes… tap what you covered:</p>
        <div class="rv-ticks">${f.inc.map((p, i) => `<button class="rv-tick${F.ticks.includes(i) ? " on" : ""}" data-ftick="${i}">${F.ticks.includes(i) ? "✅" : "⬜"} ${p}</button>`).join("")}</div>
        ${F.shown ? `<div class="rv-model"><span class="pill">💬 Plain-language version</span><p>${f.m}</p></div><button class="btn primary big" data-act="st-tocheck">One quick check ➜</button>`
          : `<button class="btn primary big" data-act="st-showf">Show a plain-language version ➜</button>`}`
        : `<button class="btn primary big" data-act="st-said">I've explained it ➜</button>`}
    </section>`;
  }
  if (P.phase === "check") {
    const c = e.check, over = P.chose !== null;
    P.perm ||= shuffle([...c.o.keys()]);
    return `${head}<section class="card sm-screen"><span class="pill">✔ One-tap check</span><h2 class="rv-q">${c.q}</h2>
      <div class="rv-opts">${P.perm.map(o => `<button class="rv-opt${!over ? "" : o === c.a ? " right" : o === P.chose ? " wrong" : " dim"}" data-sopt="${o}"${over ? " disabled" : ""}>${c.o[o]}</button>`).join("")}</div>
      ${over ? `<div class="rv-fb ${P.chose === c.a ? "good" : "bad"}"><b>${P.chose === c.a ? "Nice." : "Not quite."}</b> ${c.y}</div><button class="btn primary big" data-act="st-finish">Collect your card 🃏</button>` : ""}
    </section>`;
  }
  // done
  const nx = nextEp();
  return `<section class="card sm-screen center sm-done">
    <p class="small muted">Episode complete · +${P.xp ?? 0} XP</p>
    <div class="sm-card big flip"><b class="e">${e.card[0]}</b><b>${e.card[1]}</b><span>${e.card[2]}</span></div>
    <h2 class="rv-q">New insight card!</h2>
    <p class="muted">${doneCount()}/${N} collected.${chDone(e.ch) && !(st().boss[e.ch] >= 4) ? ` The Chapter ${CH[e.ch].n} boss is unlocked. 👹` : ""}</p>
    <div class="row" style="justify-content:center">
      ${chDone(e.ch) && !(st().boss[e.ch] >= 4) ? `<button class="btn primary" data-boss="${e.ch}">Fight the boss 👹</button>` : nx ? `<button class="btn primary" data-ep="${nx}">Next: ${EP[nx].t} ➜</button>` : ""}
      <button class="btn" data-act="st-map">Back to the map</button></div></section>`;
}

// ---------- boss ----------
function bossPool(ch) {
  const c = CH[ch];
  const fromEps = D.episodes.filter(e => e.ch === ch).map(e => e.check);
  const fromItems = REVISE.items.filter(i => c.topics.includes(i.t) && (i.k === "mc" || i.k === "tf"))
    .map(i => (i.k === "tf" ? { q: `Fact or myth: “${i.q}”`, o: ["Fact", "Myth"], a: i.a ? 0 : 1, y: i.y } : { q: i.q, o: i.o, a: i.a, y: i.y }));
  return shuffle([...fromEps, ...fromItems]).slice(0, 5).map(q => ({ ...q, perm: q.o.length === 2 ? [0, 1] : shuffle([...q.o.keys()]) }));
}
function bossHtml() {
  const B = ui.B, c = CH[B.ch];
  if (B.i >= B.qs.length) {
    const win = B.right >= 4;
    return `<section class="card sm-screen center"><div class="rv-emoji">${win ? "🏆" : "👹"}</div>
      <h2 class="rv-q">${win ? `Chapter ${c.n} boss defeated!` : "The boss survives… for now."}</h2>
      <p class="muted">${B.right}/5 right${win ? ` · +${B.xp} XP` : ". You need 4 to win."}</p>
      <div class="row" style="justify-content:center">${win ? "" : `<button class="btn primary" data-boss="${B.ch}">Rematch 👹</button>`}<button class="btn${win ? " primary" : ""}" data-act="st-map">Back to the map</button></div></section>`;
  }
  const q = B.qs[B.i], over = B.chose !== null;
  return `<div class="row-between sm-top"><button class="link" data-act="st-map">← Map</button><span class="small muted">👹 Chapter ${c.n} boss · ${B.i + 1}/5</span><b aria-label="${2 - Math.min(2, B.wrong)} lives left">${"❤️".repeat(2 - Math.min(2, B.wrong))}${"🖤".repeat(Math.min(2, B.wrong))}</b></div>
    <section class="card sm-screen boss"><h2 class="rv-q">${q.q}</h2>
    <div class="rv-opts">${q.perm.map(o => `<button class="rv-opt${!over ? "" : o === q.a ? " right" : o === B.chose ? " wrong" : " dim"}" data-bopt="${o}"${over ? " disabled" : ""}>${q.o[o]}</button>`).join("")}</div>
    ${over ? `<div class="rv-fb ${B.chose === q.a ? "good" : "bad"}"><b>${B.chose === q.a ? "Hit! 💥" : "Ouch."}</b> ${q.y}</div><button class="btn primary big" data-act="st-bnext">${B.i === 4 ? "See the result" : "Next ➜"}</button>` : ""}</section>`;
}

// ---------- cases ----------
function caseHtml() {
  const K = ui.K, k = CASE[K.id], node = k.nodes[K.node];
  const trail = K.path.map(([, label]) => `<li>${label}</li>`).join("");
  const top = `<div class="row-between sm-top"><button class="link" data-act="st-map">← Map</button><span class="small muted">🧭 ${k.t}</span><span></span></div>
    ${trail ? `<ol class="sm-trail">${trail}</ol>` : ""}`;
  if (node.end) {
    const face = { great: ["🌟", "Best outcome"], ok: ["👍", "Decent outcome"], bad: ["💥", "That backfired"] }[node.end];
    return `${top}<section class="card sm-screen sm-end ${node.end}"><div class="rv-emoji">${face[0]}</div><h2 class="rv-q">${face[1]}</h2>
      <p>${node.s}</p><div class="sm-lens"><b>🧠 Debrief</b><span>${node.d}</span></div>
      <div class="row">${node.end !== "great" ? `<button class="btn primary" data-case="${k.id}">Try another path</button>` : ""}<button class="btn${node.end === "great" ? " primary" : ""}" data-act="st-map">Back to the map</button></div></section>`;
  }
  return `${top}<section class="card sm-screen"><p class="sm-scene">${node.s}</p><p class="small muted">What do you do?</p>
    <div class="rv-opts">${node.ch.map(([label, to], i) => `<button class="rv-opt" data-kgo="${i}">${label}</button>`).join("")}</div></section>`;
}

// ---------- public: render and clicks ----------
export function storyPane() {
  if (ui.P) return playerHtml();
  if (ui.B) return bossHtml();
  if (ui.K) return caseHtml();
  return mapHtml();
}

// Called after each render: read the screen aloud if that's switched on.
export function afterStoryRender() {
  const P = ui.P;
  if (!P || P.phase !== "screens" || !st().listen) { ui.spoken = ""; return; }
  const key = `${P.ep}:${P.i}`;
  if (ui.spoken === key) return;
  ui.spoken = key;
  const sc = EP[P.ep].screens[P.i];
  speak(`${P.i === 0 ? EP[P.ep].hook + ". " : ""}${sc.h}. ${visualText(sc.x)}. ${sc.s} ${sc.ws ? "Your weak spot: " + sc.ws : ""} ${sc.lens ? "NETS lens: " + sc.lens : ""}`);
}

// Returns "save" (state changed), "draw" (view changed) or null (not ours).
export function storyClick(d, b, root) {
  const s = st();
  if (d.ep) { stopTimer(); ui.B = ui.K = null; openEp(d.ep); return "save"; }
  if (d.boss) { ui.P = ui.K = null; ui.B = { ch: d.boss, qs: bossPool(d.boss), i: 0, right: 0, wrong: 0, chose: null }; return "draw"; }
  if (d.case) { ui.P = ui.B = null; ui.K = { id: d.case, node: CASE[d.case].start, path: [] }; return "draw"; }
  switch (d.act) {
    case "st-go": {
      const cur = s.cur && !s.done[s.cur.ep] ? s.cur.ep : nextEp() || ORDER[0];
      openEp(cur); return "save";
    }
    case "st-map": stopTimer(); if (canSpeak) speechSynthesis.cancel(); ui.P = ui.B = ui.K = null; return "draw";
    case "st-listen": s.listen = !s.listen; if (!s.listen && canSpeak) speechSynthesis.cancel(); return "save";
    case "st-speak": { const P = ui.P, sc = EP[P.ep].screens[P.i]; speak(`${sc.h}. ${visualText(sc.x)}. ${sc.s} ${sc.ws || ""} ${sc.lens || ""}`); return null; }
    case "st-back": ui.P.i = Math.max(0, ui.P.i - 1); mark(ui.P); return "save";
    case "st-next": {
      const P = ui.P, n = EP[P.ep].screens.length;
      if (P.i < n - 1) { P.i++; mark(P); } else { P.phase = "friend"; if (canSpeak) speechSynthesis.cancel(); }
      return "save";
    }
    case "st-timer":
      if (ui.timer) { stopTimer(); return "draw"; }
      ui.P.fr.left = 60; ui.t0 = Date.now();
      ui.timer = setInterval(() => {
        const F = ui.P?.fr; if (!F) return stopTimer();
        F.left = Math.max(0, 60 - Math.floor((Date.now() - ui.t0) / 1000));
        const el = root.querySelector("#sm-sec"); if (el) el.textContent = F.left;
        if (!F.left) { stopTimer(); F.said = true; root.dispatchEvent(new CustomEvent("story-redraw")); }
      }, 250);
      b.textContent = "Stop"; return null;
    case "st-said": stopTimer(); ui.P.fr.said = true; return "draw";
    case "st-showf": ui.P.fr.shown = true; return "draw";
    case "st-tocheck": ui.P.phase = "check"; return "draw";
    case "st-finish": {
      const P = ui.P, first = !s.done[P.ep];
      if (first) { s.done[P.ep] = today(); award(XP_EP, "Episode complete 📖"); }
      P.xp = first ? XP_EP : 0; P.phase = "done"; s.cur = null;
      confetti(chDone(EP[P.ep].ch));
      return "save";
    }
    case "st-bnext": {
      const B = ui.B; B.i++; B.chose = null;
      if (B.i >= B.qs.length) {
        const prev = s.boss[B.ch]; s.boss[B.ch] = Math.max(prev ?? 0, B.right);
        B.xp = B.right >= 4 && !(prev >= 4) ? XP_BOSS : 0;
        if (B.right >= 4) { confetti(true); if (B.xp) award(B.xp, `Chapter ${CH[B.ch].n} boss defeated 🏆`); }
        return "save";
      }
      return "draw";
    }
  }
  if (d.ftick !== undefined) { const F = ui.P.fr, i = +d.ftick; F.ticks = F.ticks.includes(i) ? F.ticks.filter(x => x !== i) : [...F.ticks, i]; return "draw"; }
  if (d.sopt !== undefined && ui.P && ui.P.chose === null) { ui.P.chose = +d.sopt; if (ui.P.chose === EP[ui.P.ep].check.a) confetti(); return "draw"; }
  if (d.bopt !== undefined && ui.B && ui.B.chose === null) { const B = ui.B; B.chose = +d.bopt; if (B.chose === B.qs[B.i].a) B.right++; else B.wrong++; return "draw"; }
  if (d.kgo !== undefined && ui.K) {
    const K = ui.K, node = CASE[K.id].nodes[K.node], [label, to] = node.ch[+d.kgo];
    K.path.push([K.node, label]); K.node = to;
    const end = CASE[K.id].nodes[to].end;
    if (end) {
      const prev = s.cases[K.id];
      if (!prev || RANK[end] > RANK[prev]) s.cases[K.id] = end;
      if (end === "great") { confetti(true); if (prev !== "great") award(XP_CASE, "Best outcome on a NETS case 🌟"); }
      return "save";
    }
    return "draw";
  }
  return null;
}
function stopTimer() { clearInterval(ui.timer); ui.timer = null; }

// Job detail view and Question bank.
import { state, save } from "../store.js";
import { STATUSES, SOURCES, COPY, MOODS } from "../content.js";
import { esc, fmtDate, safeUrl, today } from "../util.js";
import { setStatus } from "../gamify.js";
import { modal, formData, toast } from "../ui.js";
import { statusPill } from "./jobs.js";
import { resumeVersions } from "./forms.js";

const FIELDS = [
  ["company", "Company"], ["role", "Role"], ["link", "Posting link", "url"], ["location", "Location"],
  ["salaryRange", "Salary range"], ["dateApplied", "Date applied", "date"], ["nextFollowUp", "Next follow-up", "date"],
];

export function renderJob(root, id) {
  const a = state.applications.find(x => x.id === id);
  if (!a) { root.innerHTML = `<div class="empty">That application doesn't exist anymore. <a href="#/jobs">Back to Jobs</a></div>`; return; }

  root.innerHTML = `
    <header class="page-head"><a href="#/jobs" class="link">← Jobs</a>${statusPill(a.status)}</header>
    <h1>${esc(a.company)}</h1>
    <p class="muted">${esc(a.role)}${safeUrl(a.link) ? ` · <a href="${safeUrl(a.link)}" target="_blank" rel="noopener">Open posting ↗</a>` : ""}</p>

    <section class="card">
      <h2>Status</h2>
      <div class="chips">${STATUSES.map(s => `<button class="chip ${a.status === s.id ? "on" : ""}" data-status="${s.id}">${s.emoji} ${s.id}</button>`).join("")}</div>
      <ol class="timeline">${[...a.history].reverse().map(h => `<li><b>${esc(h.status)}</b>${h.note ? ` · ${esc(h.note)}` : ""} <span class="muted small">${fmtDate(h.date)}${h.via === "gmail" ? " · via Gmail 📧" : ""}</span></li>`).join("")}</ol>
    </section>

    <section class="card">
      <h2>Details</h2>
      <form class="grid2 details" autocomplete="off">
        ${FIELDS.map(([k, label, type = "text"]) => `<label>${label}<input name="${k}" type="${type}" value="${esc(a[k])}"></label>`).join("")}
        <label>Source<select name="source"><option value=""></option>${SOURCES.map(s => `<option ${s === a.source ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        <label>Résumé version<input name="resumeVersion" list="rv" value="${esc(a.resumeVersion)}"></label>
        <label>Excitement <span class="stars">${"★".repeat(a.excitement || 0)}</span><input name="excitement" type="range" min="1" max="5" value="${a.excitement || 3}"></label>
        <datalist id="rv">${resumeVersions().map(v => `<option value="${esc(v)}">`).join("")}</datalist>
        <label class="full">Notes<textarea name="notes" rows="3">${esc(a.notes)}</textarea></label>
        <label class="full">Job description<textarea name="jobDescription" rows="5" placeholder="${COPY.jdHint}">${esc(a.jobDescription)}</textarea></label>
      </form>
    </section>

    <section class="card">
      <div class="row-between"><h2>Contacts</h2><button class="chip" data-act="contact">＋ Add</button></div>
      ${a.contacts.length ? a.contacts.map((c, i) => `<div class="item">
        <div><b>${esc(c.name)}</b> <span class="muted small">${esc(c.role)}</span><br>
        <span class="small">${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""} ${safeUrl(c.linkedin) ? `<a href="${safeUrl(c.linkedin)}" target="_blank" rel="noopener">LinkedIn ↗</a>` : ""}
        ${c.lastContacted ? `<span class="muted">· last contacted ${fmtDate(c.lastContacted)}</span>` : ""}</span></div>
        <div class="row"><button class="chip" data-edit-contact="${i}">Edit</button><button class="chip" data-del-contact="${i}">✕</button></div></div>`).join("")
        : `<p class="muted small">Recruiter, hiring manager, referrer… people are the shortcut.</p>`}
    </section>

    <section class="card">
      <div class="row-between"><h2>Interviews</h2><button class="chip" data-act="interview">＋ Log</button></div>
      ${a.interviews.length ? a.interviews.map((v, i) => `<div class="item">
        <div><b>${esc(v.round || "Interview")}</b> <span class="muted small">${fmtDate(v.date)}${v.interviewer ? ` · ${esc(v.interviewer)}` : ""} ${v.feeling ? MOODS[v.feeling - 1] : ""}</span>
        ${v.questions ? `<div class="small pre">${esc(v.questions)}</div>` : ""}
        ${v.reflection ? `<div class="small muted pre">${esc(v.reflection)}</div>` : ""}</div>
        <div class="row"><button class="chip" data-edit-int="${i}">Edit</button><button class="chip" data-del-int="${i}">✕</button></div></div>`).join("")
        : `<p class="muted small">After each interview, jot down the questions. They go into your question bank.</p>`}
    </section>

    <button class="btn danger" data-act="delete">Delete application</button>`;

  const form = root.querySelector(".details");
  form.addEventListener("change", e => {
    const { name, value } = e.target;
    a[name] = name === "excitement" ? +value : value.trim();
    save(true);
    if (name === "excitement") root.querySelector(".stars").textContent = "★".repeat(a.excitement);
    toast("Saved", { ms: 1000 });
  });

  root.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.status) setStatus(a, d.status);
    else if (d.act === "contact") editContact(a);
    else if (d.editContact) editContact(a, +d.editContact);
    else if (d.delContact) { a.contacts.splice(+d.delContact, 1); save(); }
    else if (d.act === "interview") editInterview(a);
    else if (d.editInt) editInterview(a, +d.editInt);
    else if (d.delInt) { a.interviews.splice(+d.delInt, 1); save(); }
    else if (d.act === "delete") {
      const idx = state.applications.indexOf(a);
      state.applications.splice(idx, 1);
      save();
      location.hash = "#/jobs";
      toast(`Deleted ${a.company}`, { action: "Undo", ms: 6000, onAction: () => { state.applications.splice(idx, 0, a); save(); } });
    }
  });
}

function editContact(a, i) {
  const c = i === undefined ? {} : a.contacts[i];
  modal(`<h2>${i === undefined ? "Add" : "Edit"} contact</h2>
    <form class="stack" autocomplete="off">
      <input name="name" placeholder="Name *" required value="${esc(c.name)}">
      <input name="role" placeholder="Role (e.g. Recruiter)" value="${esc(c.role)}">
      <input name="email" type="email" placeholder="Email" value="${esc(c.email)}">
      <input name="linkedin" type="url" placeholder="LinkedIn URL" value="${esc(c.linkedin)}">
      <label>Last contacted<input name="lastContacted" type="date" value="${esc(c.lastContacted || today())}"></label>
      <div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Save</button></div>
    </form>`, (root, close) => root.querySelector("form").addEventListener("submit", e => {
    e.preventDefault();
    const f = formData(e.target);
    if (i === undefined) a.contacts.push(f); else a.contacts[i] = f;
    save(); close();
  }));
}

function editInterview(a, i) {
  const v = i === undefined ? { date: today(), feeling: 3 } : a.interviews[i];
  modal(`<h2>${i === undefined ? "Log" : "Edit"} interview</h2>
    <form class="stack" autocomplete="off">
      <div class="grid2">
        <label>Round<input name="round" placeholder="e.g. Hiring manager" value="${esc(v.round)}"></label>
        <label>Date<input name="date" type="date" value="${esc(v.date)}"></label>
      </div>
      <input name="interviewer" placeholder="Interviewer" value="${esc(v.interviewer)}">
      <label>Questions asked (one per line)<textarea name="questions" rows="4">${esc(v.questions)}</textarea></label>
      <label>Reflection<textarea name="reflection" rows="3" placeholder="What went well? What would you say differently?">${esc(v.reflection)}</textarea></label>
      <label>How did it feel?<div class="moods">${MOODS.map((m, k) => `<label class="mood-radio"><input type="radio" name="feeling" value="${k + 1}" ${+v.feeling === k + 1 ? "checked" : ""}><span>${m}</span></label>`).join("")}</div></label>
      <div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Save</button></div>
    </form>`, (root, close) => root.querySelector("form").addEventListener("submit", e => {
    e.preventDefault();
    const f = formData(e.target);
    f.feeling = +f.feeling || 0;
    if (i === undefined) {
      a.interviews.push(f);
      if (!["Interview", "Offer"].includes(a.status)) { close(); setStatus(a, "Interview"); return; }
    } else a.interviews[i] = f;
    save(); close();
  }));
}

export function renderQuestions(root) {
  const groups = state.applications
    .map(a => ({ a, qs: a.interviews.flatMap(v => (v.questions || "").split("\n").map(q => q.trim()).filter(Boolean).map(q => ({ q, round: v.round, date: v.date }))) }))
    .filter(g => g.qs.length);
  root.innerHTML = `
    <header class="page-head"><a href="#/jobs" class="link">← Jobs</a></header>
    <h1>Question bank 🎤</h1>
    <p class="muted">Every question you've been asked, so you can practise the patterns.</p>
    ${groups.length ? groups.map(({ a, qs }) => `<section class="card">
      <h2><a href="#/job/${a.id}">${esc(a.company)}</a> <span class="muted small">${esc(a.role)}</span></h2>
      <ul class="qlist">${qs.map(x => `<li>${esc(x.q)} <span class="muted small">${esc(x.round || "")} · ${fmtDate(x.date)}</span></li>`).join("")}</ul>
    </section>`).join("") : `<div class="empty">No questions logged yet. Log an interview from a job's page and its questions show up here.</div>`}`;
}

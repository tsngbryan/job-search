// Jobs list.
import { state } from "../store.js";
import { STATUSES } from "../content.js";
import { esc, fmtDate } from "../util.js";
import { openAppForm } from "./forms.js";

// Filter/search/sort persist while the app is open.
const ui = { status: "All", q: "", sort: "date" };

export const statusMeta = id => STATUSES.find(s => s.id === id) || { emoji: "•", color: "#999" };
export const statusPill = id => `<span class="pill" style="--c:${statusMeta(id).color}">${statusMeta(id).emoji} ${esc(id)}</span>`;
const lastUpdate = a => a.history.at(-1)?.date || a.dateApplied || "";

export function renderJobs(root) {
  const counts = Object.fromEntries(STATUSES.map(s => [s.id, state.applications.filter(a => a.status === s.id).length]));
  root.innerHTML = `
    <header class="page-head"><h1>Jobs</h1><button class="btn primary" data-act="new">＋ New</button></header>
    <input class="search" type="search" placeholder="Search company or role" value="${esc(ui.q)}">
    <div class="chips scroll">
      <button class="chip ${ui.status === "All" ? "on" : ""}" data-status="All">All ${state.applications.length}</button>
      ${STATUSES.filter(s => counts[s.id]).map(s => `<button class="chip ${ui.status === s.id ? "on" : ""}" data-status="${s.id}">${s.emoji} ${s.id} ${counts[s.id]}</button>`).join("")}
    </div>
    <div class="row-between small">
      <a href="#/questions" class="link">🎤 Question bank</a>
      <label>Sort <select class="sort">
        <option value="date" ${ui.sort === "date" ? "selected" : ""}>Date applied</option>
        <option value="update" ${ui.sort === "update" ? "selected" : ""}>Last update</option>
        <option value="excitement" ${ui.sort === "excitement" ? "selected" : ""}>Excitement</option>
      </select></label>
    </div>
    <div class="list"></div>`;

  const list = root.querySelector(".list");
  const draw = () => {
    const q = ui.q.toLowerCase();
    let apps = state.applications.filter(a =>
      (ui.status === "All" || a.status === ui.status) &&
      (!q || `${a.company} ${a.role}`.toLowerCase().includes(q)));
    const key = { date: a => a.dateApplied || "", update: lastUpdate, excitement: a => String(a.excitement) }[ui.sort];
    apps = apps.sort((a, b) => key(b).localeCompare(key(a)));
    list.innerHTML = apps.length ? apps.map(a => `
      <a class="card job" href="#/job/${a.id}">
        <div class="row-between"><b>${esc(a.company)}</b>${statusPill(a.status)}</div>
        <div>${esc(a.role)}</div>
        <div class="muted small">${a.dateApplied ? `Applied ${fmtDate(a.dateApplied)}` : "Not applied yet"}${a.location ? ` · ${esc(a.location)}` : ""} · ${"★".repeat(a.excitement || 0)}</div>
      </a>`).join("")
      : `<div class="empty">${state.applications.length ? "Nothing matches that filter." : "No applications yet. Your first one is a quick add away ✨"}</div>`;
  };
  draw();

  root.querySelector(".search").addEventListener("input", e => { ui.q = e.target.value; draw(); });
  root.querySelector(".sort").addEventListener("change", e => { ui.sort = e.target.value; draw(); });
  root.addEventListener("click", e => {
    const b = e.target.closest("[data-status],[data-act]");
    if (!b) return;
    if (b.dataset.act === "new") openAppForm({}, app => (location.hash = `#/job/${app.id}`));
    else {
      ui.status = b.dataset.status;
      root.querySelectorAll("[data-status]").forEach(c => c.classList.toggle("on", c === b));
      draw();
    }
  });
}

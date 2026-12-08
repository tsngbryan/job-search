// Full "new application" form, shared by Today and Jobs.
import { state } from "../store.js";
import { STATUSES, SOURCES } from "../content.js";
import { esc } from "../util.js";
import { modal, formData } from "../ui.js";
import { addApplication } from "../gamify.js";

export const resumeVersions = () =>
  [...new Set(state.applications.map(a => a.resumeVersion).filter(Boolean))];

export function openAppForm(prefill = {}, onDone) {
  const p = { status: "Applied", excitement: 3, ...prefill };
  modal(`
    <h2>New application</h2>
    <form class="stack" autocomplete="off">
      <input name="company" placeholder="Company *" required value="${esc(p.company)}">
      <input name="role" placeholder="Role *" required value="${esc(p.role)}">
      <input name="link" type="url" placeholder="Posting link" value="${esc(p.link)}">
      <div class="grid2">
        <label>Status<select name="status">${STATUSES.map(s => `<option ${s.id === p.status ? "selected" : ""}>${s.id}</option>`).join("")}</select></label>
        <label>Source<select name="source"><option value=""></option>${SOURCES.map(s => `<option ${s === p.source ? "selected" : ""}>${s}</option>`).join("")}</select></label>
        <label>Location<input name="location" value="${esc(p.location)}"></label>
        <label>Salary range<input name="salaryRange" value="${esc(p.salaryRange)}"></label>
        <label>Résumé version<input name="resumeVersion" list="rv-list" value="${esc(p.resumeVersion)}"></label>
        <label>Excitement<input name="excitement" type="range" min="1" max="5" value="${p.excitement}"></label>
      </div>
      <datalist id="rv-list">${resumeVersions().map(v => `<option value="${esc(v)}">`).join("")}</datalist>
      <textarea name="jobDescription" rows="3" placeholder="Job description (postings disappear, so save it)"></textarea>
      <textarea name="notes" rows="2" placeholder="Notes"></textarea>
      <div class="row-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary">Save</button></div>
    </form>`, (root, close) => {
    root.querySelector("form").addEventListener("submit", e => {
      e.preventDefault();
      const f = formData(e.target);
      f.excitement = +f.excitement;
      for (const k in f) if (typeof f[k] === "string") f[k] = f[k].trim();
      const app = addApplication({
        ...f, emailDomains: p.emailDomains || [], via: p.via,
        ...(p.dateApplied && f.status !== "Wishlist" ? { dateApplied: p.dateApplied } : {}),
      });
      close();
      onDone?.(app);
    });
  });
}

// Dev only: ?seed=demo replaces local data with ~40 sample applications.
import { replaceState, defaults, state, save } from "./store.js";
import { today, addDays, uid } from "./util.js";
import { SOURCES, EFFORT_TYPES, MOOD_REASONS } from "./content.js";
import { checkBadges } from "./gamify.js";

const COMPANIES = ["Acme", "Globex", "Initech", "Umbrella", "Hooli", "Stark Industries", "Wayne Enterprises", "Wonka", "Cyberdyne",
  "Soylent", "Tyrell", "Aperture", "Black Mesa", "Massive Dynamic", "Pied Piper", "Vandelay", "Dunder Mifflin", "Monsters Inc",
  "Oscorp", "Gringotts"];
const ROLES = ["Product Manager", "Data Analyst", "Frontend Engineer", "UX Designer", "Operations Lead", "Customer Success Manager"];
const pick = arr => arr[(Math.random() * arr.length) | 0];

export function seedDemo() {
  const hasData = state.applications.length || state.wins.length || state.effort.length;
  if (hasData && !confirm("Demo mode: replace ALL data on this device with sample data?")) return;
  const d = defaults();
  const t = today();
  for (let i = 0; i < 40; i++) {
    const applied = addDays(t, -((Math.random() * 56) | 0));
    const r = Math.random();
    const path = r < 0.35 ? ["Applied"] : r < 0.55 ? ["Applied", "Rejected"] : r < 0.7 ? ["Applied", "Ghosted"]
      : r < 0.82 ? ["Applied", "Screening"] : r < 0.93 ? ["Applied", "Screening", "Interview"]
      : r < 0.97 ? ["Applied", "Screening", "Interview", "Rejected"] : ["Applied", "Screening", "Interview", "Offer"];
    const history = path.map((status, k) => ({ status, date: addDays(applied, k * 5) > t ? t : addDays(applied, k * 5), via: "manual" }));
    d.applications.push({
      id: uid(), company: pick(COMPANIES), role: pick(ROLES), link: "https://example.com/job", location: pick(["Remote", "Singapore", "London", "Hybrid"]),
      salaryRange: "", source: pick(SOURCES), dateApplied: applied, status: path.at(-1), excitement: 1 + ((Math.random() * 5) | 0),
      resumeVersion: pick(["v1-general", "v2-product", "v3-data"]), jobDescription: "", notes: "", nextFollowUp: i % 9 === 0 ? addDays(t, -1) : "",
      contacts: [], emailDomains: [], history,
      interviews: path.includes("Interview") ? [{ date: history[2].date, round: "Hiring manager", interviewer: "Sam", questions: "Tell me about yourself\nA time you handled conflict\nWhy this company?", reflection: "Talk more about impact.", feeling: 4 }] : [],
    });
  }
  for (let i = 0; i < 50; i++) d.effort.push({ id: uid(), date: addDays(t, -((Math.random() * 30) | 0)), type: pick(EFFORT_TYPES).id, note: "Sample activity", minutes: pick([15, 30, 60]) });
  for (let i = 1; i <= 12; i++) { const v = 1 + ((Math.random() * 5) | 0); d.moods.push({ date: addDays(t, -i), value: v, reasons: [pick(MOOD_REASONS[v - 1]), pick(MOOD_REASONS[v - 1])].filter((x, k, a) => a.indexOf(x) === k), note: "" }); }
  d.wins.push({ id: uid(), date: addDays(t, -3), text: "Nice reply from a recruiter", emoji: "💌" });
  d.progress.xp = 640;
  replaceState(d);
  checkBadges();
  save();
  history.replaceState(null, "", location.pathname + location.hash);
}

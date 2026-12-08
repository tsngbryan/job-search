// Small shared helpers: dates (local time, YYYY-MM-DD strings), escaping, ids.

const z = n => String(n).padStart(2, "0");
export const iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export function parse(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }

// Dev flag: ?today=2026-12-31 pretends it's that date (for testing streaks).
const override = new URLSearchParams(location.search).get("today");
export const today = () => (override && /^\d{4}-\d{2}-\d{2}$/.test(override) ? override : iso(new Date()));

export function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
export function weekStart(s) { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const dayOfWeek = s => parse(s).getDay(); // 0 = Sunday

export function fmtDate(s) {
  if (!s) return "";
  return parse(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
export function relDays(s) {
  const n = daysBetween(s, today());
  if (n === 0) return "today";
  if (n === 1) return "yesterday";
  if (n < 0) return `in ${-n}d`;
  return `${n}d ago`;
}

// Resolve the Theme setting ("system" | "light" | "dark") to light or dark on <html data-theme>.
const darkMQ = matchMedia("(prefers-color-scheme: dark)");
let themeSetting = "system";
export function applyTheme(setting = themeSetting) {
  themeSetting = setting;
  document.documentElement.dataset.theme = setting === "system" ? (darkMQ.matches ? "dark" : "light") : setting;
}
darkMQ.addEventListener?.("change", () => applyTheme());

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Only allow http(s) links in href attributes.
export const safeUrl = u => (/^https?:\/\//i.test(u || "") ? esc(u) : "");

export function download(filename, text, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

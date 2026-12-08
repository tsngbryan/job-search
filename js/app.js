// Bootstrap and hash router.
import { state, onChange } from "./store.js";
import { autoGhost } from "./gamify.js";
import { renderToday } from "./views/today.js";
import { renderJobs } from "./views/jobs.js";
import { renderJob, renderQuestions } from "./views/job.js";
import { renderWins } from "./views/wins.js";
import { renderStats } from "./views/stats.js";
import { renderSettings } from "./views/settings.js";

const params = new URLSearchParams(location.search);

const routes = [
  [/^#\/today$/, renderToday, "today"],
  [/^#\/jobs$/, renderJobs, "jobs"],
  [/^#\/job\/([\w-]+)$/, renderJob, "jobs"],
  [/^#\/questions$/, renderQuestions, "jobs"],
  [/^#\/wins$/, renderWins, "wins"],
  [/^#\/stats$/, renderStats, "stats"],
  [/^#\/settings$/, renderSettings, "settings"],
];

let lastHash = "";
function render() {
  const hash = location.hash || "#/today";
  const match = routes.find(([re]) => re.test(hash));
  if (!match) { location.hash = "#/today"; return; }
  const [re, fn, tab] = match;
  const main = document.getElementById("view");
  // A fresh element each time so old event listeners go away.
  const view = document.createElement("div");
  view.className = "view";
  const keepScroll = hash === lastHash ? scrollY : 0;
  main.replaceChildren(view);
  fn(view, ...(hash.match(re).slice(1)));
  scrollTo(0, keepScroll);
  lastHash = hash;
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.dataset.tab === tab));
}

document.documentElement.dataset.theme = state.settings.theme;
addEventListener("hashchange", render);
onChange(render);

async function start() {
  if (params.get("seed") === "demo") {
    const { seedDemo } = await import("./demo.js");
    seedDemo();
  }
  if (params.get("test") === "rules") {
    const { runRuleTests } = await import("./rules-test.js");
    runRuleTests(document.getElementById("view"));
    return;
  }
  autoGhost(); // no news for N days → Ghosted
  render();
}
start();

// Offline support on the live site. On localhost, add ?sw to test it.
if ("serviceWorker" in navigator && (location.protocol === "https:" || params.has("sw"))) {
  navigator.serviceWorker.register("./sw.js");
}

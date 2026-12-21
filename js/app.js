// Bootstrap and hash router.
import { state, onChange } from "./store.js";
import { autoGhost } from "./gamify.js";
import { applyTheme } from "./util.js";
import { renderToday } from "./views/today.js";
import { renderJobs } from "./views/jobs.js";
import { renderJob } from "./views/job.js";
import { renderWins } from "./views/wins.js";
import { renderStats } from "./views/stats.js";
import { renderSettings } from "./views/settings.js";
import { renderRevise } from "./views/revise.js";

const params = new URLSearchParams(location.search);

const routes = [
  [/^#\/today$/, renderToday, "today"],
  [/^#\/jobs$/, renderJobs, "jobs"],
  [/^#\/job\/([\w-]+)$/, renderJob, "jobs"],
  [/^#\/wins$/, renderWins, "wins"],
  [/^#\/stats$/, renderStats, "stats"],
  [/^#\/settings$/, renderSettings, "settings"],
  [/^#\/revise$/, renderRevise, "revise"],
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

applyTheme(state.settings.theme);
document.documentElement.dataset.style = state.settings.style || "doodle";
// Dev flag: ?style=ink previews a style without saving it.
if (params.get("style")) document.documentElement.dataset.style = params.get("style");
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
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(r => r.update());
  // When a new version takes over, reload once so the new files are used.
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
}

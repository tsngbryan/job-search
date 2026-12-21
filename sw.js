// Offline support. Online: always fetch fresh files (and refresh the offline copy).
// Offline: serve the saved copy. Bump CACHE_VERSION on every release.
const CACHE_VERSION = "jobquest-v1.10.0";
const ASSETS = [
  "./", "./index.html", "./styles.css", "./manifest.webmanifest",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
  "./fonts/patrick-hand.woff2", "./fonts/gochi-hand.woff2", "./fonts/shippori-500.woff2", "./fonts/shippori-700.woff2", "./fonts/medieval-sharp.woff2",
  "./fonts/eb-garamond.woff2", "./fonts/zen-maru-500.woff2", "./fonts/zen-maru-700.woff2",
  "./themes/doodle.css", "./themes/ink.css", "./themes/quest.css", "./themes/meadow.css",
  "./themes/art/ink-mountains.svg", "./themes/art/quest-hills.svg", "./themes/art/meadow-hills.svg",
  "./themes/art/brush.svg", "./themes/art/clouds.svg",
  "./js/app.js", "./js/store.js", "./js/content.js", "./js/gamify.js", "./js/ui.js", "./js/util.js",
  "./js/demo.js", "./js/revise-content.js", "./js/views/revise.js", "./js/story-content.js", "./js/views/story.js", "./js/gmail.js", "./js/email-rules.js", "./js/rules-test.js",
  "./js/views/today.js", "./js/views/jobs.js", "./js/views/job.js", "./js/views/wins.js", "./js/views/stats.js",
  "./js/views/settings.js", "./js/views/forms.js", "./js/views/review.js", "./js/views/inbox.js",
  "./js/views/gmail-settings.js", "./js/views/heatmap.js",
];

self.addEventListener("install", e => {
  // cache: "reload" skips the browser's HTTP cache, so we never save stale copies.
  e.waitUntil(caches.open(CACHE_VERSION)
    .then(c => Promise.all(ASSETS.map(u => fetch(u, { cache: "reload" }).then(r => r.ok && c.put(u, r)).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first for our own files; fall back to the saved copy when offline.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match("./index.html")))
  );
});

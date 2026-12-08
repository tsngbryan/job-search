// Offline cache. Bump CACHE_VERSION on every release so phones pick up the new files.
const CACHE_VERSION = "jobquest-v1.3.0";
const ASSETS = [
  "./", "./index.html", "./styles.css", "./manifest.webmanifest",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png", "./fonts/patrick-hand.woff2", "./fonts/gochi-hand.woff2",
  "./js/app.js", "./js/store.js", "./js/content.js", "./js/gamify.js", "./js/ui.js", "./js/util.js",
  "./js/demo.js", "./js/gmail.js", "./js/email-rules.js", "./js/rules-test.js",
  "./js/views/today.js", "./js/views/jobs.js", "./js/views/job.js", "./js/views/wins.js", "./js/views/stats.js",
  "./js/views/settings.js", "./js/views/forms.js", "./js/views/review.js", "./js/views/inbox.js", "./js/views/gmail-settings.js", "./js/views/heatmap.js",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache-first for our own files; everything else (Google APIs) goes to the network.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});

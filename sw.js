// FindSocks – păstrează aplicația pe telefon, ca să meargă și fără internet.
// După ORICE modificare publicată crește numărul de mai jos, altfel telefoanele pot păstra versiunea veche.
const CACHE = "findsocks-v8";
const SHELL = ["./", "index.html", "test.html", "style.css", "i18n.js", "match.js", "camera.js", "app.js", "pairs.js", "ai.js", "floor.js", "samples.js", "test.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-180.png"];

self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  // ștergem doar versiunile noastre vechi: pe aceeași adresă pot fi și alte aplicații
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("findsocks-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // întâi internetul (versiunea nouă), apoi ce avem păstrat
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});

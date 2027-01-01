const cacheName = "coffee-log-shell-v2";
const shell = ["/offline.html", "/offline.js"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("coffee-log-shell-") && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (shell.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(cacheName).then(async cache =>
      await cache.match(url.pathname) || fetch(request)));
  } else if (request.mode === "navigate" && !url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request).catch(async () =>
      await (await caches.open(cacheName)).match("/offline.html") || Response.error()));
  }
});

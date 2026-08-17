/* Minimal service worker: exists so the PWA is installable. Network-first
   pass-through — no caching games while the product is iterating daily. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});

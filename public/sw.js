// Caches the app shell and assets so the game opens offline. Only Vite's content-hashed /assets/ files are cache-first;
// pages and unhashed files (sprites, items, backgrounds) are network-first so updated art is never masked by a stale copy.
const CACHE = "darkages-v3";

self.addEventListener("install", (e) => {
  e.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => /^darkages-v\d+$/.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // Never fall back to an old shell on refresh; retain the new shell for offline reopening.
  if (url.searchParams.has("_update")) {
    e.respondWith(fetch(req, { cache: "no-store" }).then(async (res) => {
      if (req.mode === "navigate" && res.ok && res.headers.get("content-type")?.includes("text/html")) {
        url.searchParams.delete("_update");
        const cache = await caches.open(CACHE);
        for (const shell of new Set([url.href, new URL("./", url).href])) {
          await cache.put(shell, res.clone());
        }
      }
      return res;
    }));
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const hashed = url.pathname.includes("/assets/");
      const network = fetch(req, { cache: hashed ? "default" : "no-cache" }).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return hashed && cached ? cached : network;
    }),
  );
});

// Best-effort arrival alerts: the page sends the delay, and the worker shows the notification if it is still running then.
let arrivalTimer = null;
self.addEventListener("message", (e) => {
  const msg = e.data ?? {};
  if (msg.type === "activate-update") e.waitUntil(self.skipWaiting());
  if (msg.type === "cancel") clearTimeout(arrivalTimer);
  if (msg.type === "arrival") {
    clearTimeout(arrivalTimer);
    arrivalTimer = setTimeout(() => {
      self.registration.showNotification("Darkages", { body: msg.body, tag: "arrival", icon: "icon-192.png" });
    }, msg.delay);
  }
});

// Web Push from the worker in worker/: the push carries no data, so the text is generic and the tag replaces a local alert.
self.addEventListener("push", (e) => {
  e.waitUntil(self.registration.showNotification("Darkages", { body: "Something you started has finished.", tag: "arrival", icon: "icon-192.png" }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow("./"))));
});

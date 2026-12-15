/* Nabd service worker: keeps the app shell available so it opens like an installed app. Data always comes live from Apps Script. */
const CACHE = "nabd-v23";
const SHELL = ["./", "index.html", "app.js", "tools.js", "report.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "amjad.png", "nahda.png", "msc.png", "me.jpg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: "window" }).then(ws => { const w = ws[0]; return w ? w.focus() : clients.openWindow("./"); })); });

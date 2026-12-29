// Studio — service worker : installation en appli, partage Android, écoute hors connexion.
// Créé par Gauthier Doumont
const CACHE = "studio-v4";
const AUDIO = "studio-audio-v1";     // titres téléchargés sur l'appareil (gérés par player.js)
const COVERS = "studio-covers-v1";   // pochettes des titres téléchargés
const SHELL = ["/", "/static/style.css", "/static/player.css", "/static/native.js", "/static/app.js", "/static/player.js",
  "/static/icon.svg", "/static/icon-192.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  const keep = new Set([CACHE, AUDIO, COVERS]);
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Les titres ne passent plus par ici : le lecteur lit les titres téléchargés directement depuis l'appareil,
// et les autres directement depuis le NAS. (Un intermédiaire pouvait être stoppé par Android écran éteint
// et couper la musique.) — Gauthier Doumont

// Pochettes : depuis l'appareil si elles y sont (hors connexion), sinon depuis le NAS
async function serveCover(req) {
  const u = new URL(req.url);
  const cache = await caches.open(COVERS);
  const hit = await cache.match(u.pathname + u.search);
  if (hit) return hit;
  try { return await fetch(req); }
  catch (_) { return new Response("", { status: 404 }); }
}

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname === "/api/cover") { e.respondWith(serveCover(e.request)); return; }
  if (u.pathname.startsWith("/api/") || u.pathname === "/share") return;
  // Interface : réseau d'abord, sans cache du navigateur (jamais de fichiers périmés),
  // copie locale si le NAS est injoignable
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => {
    if (r.ok) {
      const copy = r.clone();
      caches.open(CACHE).then(async (c) => {
        await c.put(e.request, copy);
        // anciennes versions du même fichier (?v=…) : on fait le ménage
        for (const k of await c.keys()) {
          const ku = new URL(k.url);
          if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k);
        }
      });
    }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: u.pathname === "/" }).then((r) => r || caches.match("/"))));
});

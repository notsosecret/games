// Lets the game start and drive without a connection. offline.js fills the cache; this only looks things up.
// A file with ?v= in its address never changes, so a kept copy is always right. Everything else comes from the network first.
const NAME = 'linke-spur';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const kept = (r, loose) => caches.open(NAME).then(c => c.match(r, { ignoreSearch: loose }));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.searchParams.has('v')) { e.respondWith(kept(r).catch(() => null).then(q => q || fetch(r).catch(async err => { const old = await kept(r, true); if (old) return old; throw err; }))); return; }
  e.respondWith(new Promise((ok, no) => { let over = false; const from = async err => { const q = await kept(r.mode === 'navigate' ? u.origin + u.pathname : r, true).catch(() => null); if (over) return; if (q) { over = true; ok(q); } else if (err) { over = true; no(err); } }; const t = setTimeout(from, 6000); fetch(r).then(q => { clearTimeout(t); if (!over) { over = true; ok(q); } }, err => { clearTimeout(t); from(err); }); }));
});

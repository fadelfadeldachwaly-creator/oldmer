/* Our Little World: offline worker.
   - app files (html/css/js): saved the first time, refreshed quietly in the background
   - photos and songs: served from "olw-media" when she has pressed "Download for offline"
   - texts / song lists: network first, last copy used when offline
   The downloaded photos and songs live inside the app's own storage (not in her files or photos). */
const SHELL = 'olw-shell-v11', API = 'olw-api-v1', MEDIA = 'olw-media';

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    let files = ['/'];
    try { files = ['/', ...(await (await fetch('/api/shell', { cache: 'no-store' })).json()).files]; } catch (err) { /* offline install: retry on next visit */ }
    await Promise.all(files.map(f => cache.add(new Request(f, { cache: 'reload' })).catch(() => {})));
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('olw-shell-') && k !== SHELL || k.startsWith('olw-api-') && k !== API) await caches.delete(k);
    await self.clients.claim();
  })());
});

/* Cache API stores whole files; the audio element asks for byte ranges, so answer those from the stored file */
async function ranged(req, res) {
  const range = req.headers.get('range'); if (!range || !res || res.status !== 200) return res;
  const m = /bytes=(\d*)-(\d*)/.exec(range); if (!m) return res;
  const blob = await res.blob(), size = blob.size;
  let start = m[1] === '' ? Math.max(0, size - +m[2]) : +m[1];
  let end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(+m[2], size - 1);
  if (start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const p = url.pathname;

  if (p === '/api/content' || p === '/api/songs' || p === '/api/media' || p === '/api/notes' || p === '/api/gallery' || p === '/api/letters') {            // network first, last copy when offline
    e.respondWith((async () => {
      const cache = await caches.open(API);
      try { const res = await fetch(req); if (res.ok) cache.put(p, res.clone()); return res; }
      catch (err) { const hit = await cache.match(p); if (hit) return hit; throw err; }
    })());
    return;
  }
  if (p.startsWith('/media/') || p.startsWith('/songs/')) {                          // downloaded files first
    e.respondWith((async () => {
      const hit = await (await caches.open(MEDIA)).match(p);
      if (hit) return ranged(req, hit);
      return fetch(req);
    })());
    return;
  }
  if (p.startsWith('/api/')) return;
  e.respondWith((async () => {                                                        // app files: fresh copy when online (so updates show at once), saved copy when offline
    const cache = await caches.open(SHELL);
    const key = req.mode === 'navigate' ? '/' : req;
    try {
      const res = await Promise.race([fetch(req, { cache: 'no-cache' }), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000))]);
      if (res.ok) cache.put(key, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(key, { ignoreSearch: true });
      return hit || new Response('You are offline.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});

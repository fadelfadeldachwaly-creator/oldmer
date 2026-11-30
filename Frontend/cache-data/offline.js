'use strict';
/* ================= OFFLINE DOWNLOADS =================
   Like "downloads" in a music app: the photos and songs are saved inside the app's own storage
   (the browser's Cache Storage), not into her files or photo gallery. */
const OFFLINE = {
  supported: 'serviceWorker' in navigator && 'caches' in window,
  cacheName: 'olw-media',
  controller: null,
  register() { if (this.supported) navigator.serviceWorker.register('/sw.js').catch(() => {}); },
  /* every photo and song the site knows about */
  async files() {
    const urls = new Set();
    const add = f => { if (f && !/^(https?:|data:)/.test(f)) urls.add(media(f)); };
    (C.photos || []).forEach(p => add(p.src)); (C.home.heroPhotos || []).forEach(add); add(C.final && C.final.photo);
    ((C.surprises || {}).ghostPhotos || []).forEach(add); (C.chapters || []).forEach(c => (c.photos || []).forEach(add));
    (C.songs || []).forEach(s => { if (s.audio) add(s.audio); });
    try { (await api('/api/media')).files.forEach(add); } catch (e) { /* fine */ }
    const items = [...urls].map(u => ({ url: u, kind: 'photo' }));
    try { (await api('/api/songs')).groups.forEach(g => g.tracks.forEach(t => items.push({ url: t.url, kind: 'song' }))); } catch (e) { /* fine */ }
    return items;
  },
  async summary() {
    if (!this.supported) return { count: 0, bytes: 0 };
    try {
      const cache = await caches.open(this.cacheName), keys = await cache.keys();
      let bytes = 0; for (const k of keys) { const r = await cache.match(k); bytes += +(r.headers.get('content-length') || 0); }
      return { count: keys.length, bytes };
    } catch (e) { return { count: 0, bytes: 0 }; }
  },
  /* downloads everything; onProgress({done,total,bytes,current}); signal.aborted cancels */
  async download(onProgress, signal) {
    const cache = await caches.open(this.cacheName);
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* optional */ }
    const items = await this.files(), total = items.length; let done = 0, bytes = 0, failed = 0, next = 0;
    const known = new Set((await cache.keys()).map(r => new URL(r.url).pathname));
    const one = async it => {
      const path = it.url.split('?')[0];
      if (known.has(path)) { const r = await cache.match(path); bytes += +(r.headers.get('content-length') || 0); return; }
      const res = await fetch(it.url, { credentials: 'same-origin' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const blob = await res.blob();
      await cache.put(path, new Response(blob, { headers: { 'Content-Type': res.headers.get('content-type') || 'application/octet-stream', 'Content-Length': String(blob.size) } }));
      bytes += blob.size;
    };
    const worker = async () => {
      while (next < total && !(signal && signal.aborted)) {
        const it = items[next++];
        try { await one(it); } catch (e) {
          if (e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message))) throw Object.assign(new Error('This phone has no more room for downloads. Free up some space and try again.'), { quota: true });
          failed++;
        }
        done++; onProgress && onProgress({ done, total, bytes, failed, kind: it.kind });
      }
    };
    onProgress && onProgress({ done: 0, total, bytes: 0, failed: 0 });
    await Promise.all([worker(), worker()]);
    return { done, total, bytes, failed, cancelled: !!(signal && signal.aborted) };
  },
  async remove() { if (this.supported) await caches.delete(this.cacheName); },
  fmt(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
};
OFFLINE.register();
/* "Install app" button support */
let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; document.dispatchEvent(new Event('olw-installable')); });

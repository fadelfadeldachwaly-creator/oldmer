'use strict';
/* ================= MUSIC PLAYER (one player for the whole app, never autoplays) ================= */
const PL = { audio: new Audio(), queue: [], i: -1, groups: [], sel: null, loaded: false, shuffle: false, repeat: 'off' };
PL.audio.preload = 'none';
const fmtT = s => { if (!isFinite(s)) return '0:00'; s = Math.floor(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function plPlay(queue, i) {
  PL.queue = queue; PL.i = i; const t = queue[i]; if (!t) return;
  PL.audio.src = t.url;
  PL.audio.play().catch(() => toast('This song could not be played.'));
  if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist }); } catch (e) { /* ignore */ } }
  plRender(); saveLast(0);
}
/* remember the last song so Home can offer to continue it (never autoplays) */
function saveLast(t) {
  if (PL.i < 0 || !PL.queue.length) return;
  const q = PL.queue.slice(0, 200).map(x => ({ title: x.title, artist: x.artist, url: x.url }));
  const i = q.findIndex(x => x.url === PL.queue[PL.i].url);
  try { local.set('last', JSON.stringify({ q, i: Math.max(0, i), t: Math.floor(t || 0) })); } catch (e) { /* ignore */ }
}
function resumeLast() {
  const L = getJSON(local, 'last', null); if (!L || !L.q || !L.q[L.i]) return false;
  plPlay(L.q, L.i);
  if (L.t > 2) PL.audio.addEventListener('loadedmetadata', () => { try { PL.audio.currentTime = L.t; } catch (e) { /* ignore */ } }, { once: true });
  return true;
}
function updateResume() {
  const c = $('#resumeCard'); if (!c) return;
  const L = getJSON(local, 'last', null), cur = PL.queue[PL.i], t = cur || (L && L.q && L.q[L.i]);
  $('.rs-title', c).textContent = t ? t.title : 'Nothing played yet';
  $('.rs-artist', c).textContent = t ? t.artist + (!cur && L && L.t > 2 ? ' · from ' + fmtT(L.t) : '') : 'Pick a song in Our Music';
  const playing = !PL.audio.paused;
  $('.rs-btn', c).replaceChildren(icon(playing ? 'pause' : 'play'));
  $('.rs-btn', c).setAttribute('aria-label', playing ? 'Pause' : t ? 'Continue the last song' : 'Open Our Music');
  c.dataset.playing = String(playing);
}
function resumeClick() {
  if (PL.i >= 0) return plToggle();
  if (!resumeLast()) location.hash = '#/music';
}
function plToggle() { if (PL.i < 0) return; PL.audio.paused ? PL.audio.play().catch(() => {}) : PL.audio.pause(); }
function plStep(d) {
  const L = PL.queue.length; if (!L) return;
  if (PL.shuffle && d > 0 && L > 1) { let n; do { n = Math.floor(Math.random() * L); } while (n === PL.i); return plPlay(PL.queue, n); }
  const n = PL.i + d;
  if (n >= 0 && n < L) plPlay(PL.queue, n);
  else if (d > 0 && PL.repeat === 'all') plPlay(PL.queue, 0);
  else if (d > 0) { PL.audio.pause(); PL.audio.currentTime = 0; }
}
function plStop() { PL.audio.pause(); PL.audio.removeAttribute('src'); PL.audio.load(); PL.i = -1; plRender(); }
function plRender() {
  const t = PL.queue[PL.i], playing = !PL.audio.paused;
  $$('.pl-title').forEach(e => e.textContent = t ? t.title : 'Nothing playing yet');
  $$('.pl-artist').forEach(e => e.textContent = t ? t.artist : 'Pick a song below');
  $$('[data-pl="toggle"]').forEach(b => { b.replaceChildren(icon(playing ? 'pause' : 'play')); b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); });
  $$('.track').forEach(b => b.setAttribute('aria-current', String(!!t && b.dataset.url === t.url)));
  document.body.classList.toggle('is-playing', playing);
  $$('[data-playing]').forEach(e => e.dataset.playing = String(playing));
  $$('.track').forEach(b => b.classList.toggle('on', !!t && b.dataset.url === t.url));
  $$('[data-pl="shuffle"]').forEach(b => b.setAttribute('aria-pressed', String(PL.shuffle)));
  $$('[data-pl="repeat"]').forEach(b => { b.setAttribute('aria-pressed', String(PL.repeat !== 'off')); b.dataset.mode = PL.repeat; b.setAttribute('aria-label', 'Repeat: ' + PL.repeat); });
  updateMini(); updateResume();
}
function plTime() {
  const d = PL.audio.duration, c = PL.audio.currentTime;
  $$('.pl-seek').forEach(r => { if (!r.matches(':active')) { r.max = isFinite(d) ? d : 0; r.value = c; }
    r.style.setProperty('--p', isFinite(d) && d ? (c / d * 100) + '%' : '0%'); });
  $$('.pl-cur').forEach(e => e.textContent = fmtT(c)); $$('.pl-dur').forEach(e => e.textContent = fmtT(d));
}
function updateMini() { const m = $('#miniPlayer'); if (!m) return; m.hidden = !(appShown && PL.i >= 0 && currentId() !== 'music'); document.body.classList.toggle('has-mini', !m.hidden); }
PL.audio.addEventListener('play', plRender); PL.audio.addEventListener('pause', plRender);
let lastSave = 0;
PL.audio.addEventListener('timeupdate', () => { plTime(); const n = Date.now(); if (!PL.audio.paused && n - lastSave > 4000) { lastSave = n; saveLast(PL.audio.currentTime); } });
PL.audio.addEventListener('pause', () => saveLast(PL.audio.currentTime));
PL.audio.addEventListener('ended', () => { if (PL.repeat === 'one') { PL.audio.currentTime = 0; PL.audio.play().catch(() => {}); } else plStep(1); });
PL.audio.addEventListener('error', () => { if (PL.audio.getAttribute('src')) toast('This song could not be played.'); });
if ('mediaSession' in navigator) { try { navigator.mediaSession.setActionHandler('previoustrack', () => plStep(-1)); navigator.mediaSession.setActionHandler('nexttrack', () => plStep(1)); } catch (e) { /* ignore */ } }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pl]'); if (!b) return;
  const a = b.dataset.pl; if (a === 'toggle') plToggle(); else if (a === 'next') plStep(1); else if (a === 'prev') plStep(-1); else if (a === 'stop') plStop();
  else if (a === 'shuffle') { PL.shuffle = !PL.shuffle; plRender(); }
  else if (a === 'repeat') { PL.repeat = { off: 'all', all: 'one', one: 'off' }[PL.repeat]; plRender(); }
});
document.addEventListener('input', e => { if (e.target.matches('.pl-seek')) { PL.audio.currentTime = +e.target.value; plTime(); } });


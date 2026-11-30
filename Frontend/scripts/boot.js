'use strict';
/* ================= BOOT ================= */
async function lock(keepEntered) {
  try { await api('/api/lock', {}); } catch (e) { /* ignore */ }
  if (keepEntered !== true) session.del('entered');
  try { const c = await caches.open('olw-api-v1'); await c.delete('/api/notes'); } catch (e) { /* ignore */ } history.replaceState(null, '', location.pathname); location.reload();
}
let built = false;
async function loadContent() {
  if (built) return;
  C = await api('/api/content');
  /* photos dropped into the media folder show up on their own */
  try {
    const used = new Set([...C.photos.map(p => p.src), ...(C.home.heroPhotos || []), C.final.photo, ...((C.surprises || {}).ghostPhotos || []), ...C.chapters.flatMap(c => c.photos || [])].filter(Boolean));
    const files = (await api('/api/media')).files.filter(f => !used.has(f));
    for (const f of files) C.photos.push({ src: f, type: /\.(mp4|mov|webm)$/i.test(f) ? 'video' : 'image', date: '', album: '', caption: '', alt: 'A photo from our memories' });
  } catch (e) { /* the gallery still works without the extras */ }
  /* photos and videos added from the site, and edited captions */
  try {
    const g = await api('/api/gallery'); C.uploadMaxMB = g.maxMB || 150;
    C.photos.forEach(p => { if (g.captions[p.src] !== undefined) p.caption = g.captions[p.src]; if (g.dates[p.src] !== undefined) p.date = g.dates[p.src]; });
    g.items.forEach(it => C.photos.push({ src: it.src, type: it.type, date: it.date || '', album: '', caption: it.caption || '', alt: '', id: it.id, upload: true, by: it.by }));
  } catch (e) { /* fine */ }
  buildNav();
  renderHome(); renderStory(); renderMemories(); renderMusic(); renderFinal(); renderSettings();
  $('#miniPlayer [data-pl="next"]').replaceChildren(icon('next')); $('#miniPlayer [data-pl="stop"]').replaceChildren(icon('x'));
  plRender();
  built = true;
}
async function enterFlow() {
  await loadContent();
  if (session.get('entered') === '1') { show('app'); startApp(); } else goWelcome();
}
/* what comes after the password: log in with email (once), make a pattern, then come in */
async function afterPassword() {
  try { SERVER = await api('/api/status'); } catch (e) { /* keep going */ }
  return route2();
}
async function afterLogin() {
  SERVER = await api('/api/status');
  return route2();
}
async function route2() {
  ME = SERVER.user;
  if (!ME) return showLogin();
  if (!ME.patternSet) return showPattern('create');
  touchActive(); return enterFlow();
}
async function boot() {
  syncThemeUI();
  $('#replayBtn').addEventListener('click', replay);
  $('#lockBtn').addEventListener('click', lock);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && appShown && currentId() === 'home') tick(); });
  let st;
  try { st = await api('/api/status'); }
  catch (e) {
    if (e.status === 0 && patDevice.has()) { setupGate({}); showPattern('offline'); return; }
    setupGate({}); $('#gateMsg').textContent = location.protocol === 'file:' ? 'Open this site through the server (npm start), not as a file.' : e.message; show('gate'); return; }
  SERVER = st; setupGate(st.gate || {});
  ME = st.user;
  if (st.access && st.user && st.user.patternSet && awayTooLong()) { showPattern('unlock'); return; }
  if (st.access && !st.user) { showLogin(); return; }
  if (st.access) { touchActive(); try { await enterFlow(); } catch (e) { show('gate'); $('#gateMsg').textContent = e.message; } }
  else if (st.patternSet && patDevice.has()) showPattern('unlock');   // a new phone starts with the password
  else show('gate');
}
boot();

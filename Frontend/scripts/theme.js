'use strict';
/* ================= FAWZEYAA THEME ================= */
const fawz = $('#fawzBtn');
function currentTheme() { return document.documentElement.dataset.theme === 'fawzeyaa' ? 'fawzeyaa' : 'default'; }
function syncThemeUI() {
  const on = currentTheme() === 'fawzeyaa';
  fawz.setAttribute('aria-pressed', String(on));
  fawz.setAttribute('aria-label', on ? 'Fawzeyaa mode is on. Tap to go back to the original look.' : 'Turn on Fawzeyaa mode');
  fawz.title = on ? 'Back to the original look' : 'Fawzeyaa';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', on ? '#150f26' : paletteBg());
  updateWinter();
  updateGhostNote();
}
function setTheme(t, animate = true) {
  const html = document.documentElement;
  if (animate && !reduced()) {
    html.classList.add('theme-animating'); clearTimeout(setTheme.t); setTheme.t = setTimeout(() => html.classList.remove('theme-animating'), 800);
    const r = fawz.getBoundingClientRect(), w = $('#wash');
    w.style.background = `radial-gradient(circle at ${r.left + r.width / 2}px ${r.top + r.height / 2}px, ${t === 'fawzeyaa' ? '#9b7bff' : '#c58b78'} 0%, transparent 65%)`;
    if (w.animate) w.animate([{ opacity: 0 }, { opacity: .55 }, { opacity: 0 }], { duration: 850, easing: 'ease-in-out' });
  }
  html.setAttribute('data-theme', t);
  local.set('theme', t);
  syncThemeUI();
  scheduleGhost(t === 'fawzeyaa');
}
fawz.querySelector('#fawzIcon').replaceWith(icon('ghost'));
fawz.addEventListener('click', () => setTheme(currentTheme() === 'fawzeyaa' ? 'default' : 'fawzeyaa'));
(function buildFx() {
  const fx = $('#fx');
  for (let i = 0; i < 7; i++) {
    const g = h('span', { class: 'fg' }); g.style.cssText = `left:${6 + i * 14}%;--s:${34 + (i * 13) % 30}px;--d:${24 + (i * 5) % 16}s;--del:${-i * 4}s`; g.append(ghostFill(false)); fx.append(g);
  }
  for (let i = 0; i < 22; i++) { const s = h('span', { class: 'st' }); s.style.cssText = `left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;--del:${-(i % 7) * .6}s`; fx.append(s); }
})();
/* ghost that follows the pointer with its eyes */
let ptr = null;
addEventListener('pointermove', e => {
  if (ptr || currentTheme() !== 'fawzeyaa' || !hero.ghost || !hero.ghost.isConnected) return;
  const { clientX: x, clientY: y } = e;
  ptr = requestAnimationFrame(() => {
    ptr = null;
    const r = hero.ghost.getBoundingClientRect(); if (!r.width) return;
    const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(2.6, d / 40);
    hero.pups.forEach(p => p.style.transform = `translate(${dx / d * k}px,${dy / d * k}px)`);
  });
}, { passive: true });

/* ----- ghost visits: the two Fawzeyaa photos peek in from the edge of the screen ----- */
let ghostTimer, ghostHide, peekEl = null;
function hidePeek(poof) {
  clearTimeout(ghostHide);
  if (!peekEl) return;
  const el = peekEl; peekEl = null;
  el.classList.remove('in'); el.classList.toggle('poof', !!poof);
  setTimeout(() => el.remove(), 600);
}
function showPeek() {
  const S = C.surprises || {};
  const photos = S.ghostPhotos || [], words = S.peekMessages || ['Hi!'];
  if (!photos.length) return;
  hidePeek();
  const side = ['left', 'right', 'bottom'][Math.floor(Math.random() * 3)];
  const img = h('img', { src: '/media/' + encodeURI(photos[Math.floor(Math.random() * photos.length)]), alt: 'Fawzeyaa peeking in' });
  const bubble = h('span', { class: 'peek-say', text: words[Math.floor(Math.random() * words.length)] });
  const el = h('button', { class: 'peek peek-' + side, type: 'button', 'aria-label': 'Fawzeyaa is peeking. Tap to send her away.' }, img, bubble);
  el.style.setProperty('--pos', (side === 'bottom' ? 15 + Math.random() * 60 : 22 + Math.random() * 45) + '%');
  el.addEventListener('click', () => hidePeek(true));
  document.body.append(el); peekEl = el;
  void el.offsetWidth; el.classList.add('in');
  ghostHide = setTimeout(() => hidePeek(false), 4800);
}
function stopGhosts() { clearTimeout(ghostTimer); hidePeek(false); }
function queueGhost(soon) {
  clearTimeout(ghostTimer);
  if (!appShown || !ghostOn || currentTheme() !== 'fawzeyaa') return;
  ghostTimer = setTimeout(() => {
    if (!document.hidden && !modalState) showPeek();
    queueGhost(false);
  }, soon ? 1300 : 30000 + Math.random() * 60000);
}
function scheduleGhost(soon) { stopGhosts(); queueGhost(soon); }

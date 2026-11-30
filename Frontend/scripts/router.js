'use strict';
/* ================= ROUTER + NAV ================= */
function currentId() { const m = location.hash.match(/^#\/?([\w-]+)/); if (m && m[1] === 'dates') return 'story'; return m && VIEWS.some(v => v.id === m[1]) ? m[1] : 'home'; }
function buildNav() {
  $('#tnav').replaceChildren(...VIEWS.map(v => h('a', { href: '#/' + v.id, 'data-nav': v.id, text: v.label })));
  const bn = $('#bnav');
  bn.replaceChildren(...MAIN_MOBILE.map(id => { const v = VIEWS.find(x => x.id === id); return h('a', { href: '#/' + id, 'data-nav': id }, icon(v.icon), v.label); }),
    h('span', { id: 'moreBtnWrap', style: 'display:contents' }, h('button', { type: 'button', id: 'moreBtn', 'aria-expanded': 'false', 'aria-controls': 'more' }, icon('more'), 'More')));
  const more = $('#more');
  more.replaceChildren(...VIEWS.filter(v => !MAIN_MOBILE.includes(v.id)).map(v => h('a', { href: '#/' + v.id, 'data-nav': v.id }, icon(v.icon), v.label)));
  $('#moreBtn').addEventListener('click', () => toggleMore());
  more.addEventListener('click', e => { if (e.target.closest('a')) toggleMore(false); });
  document.addEventListener('pointerdown', e => { if (!more.hidden && !e.target.closest('#more,#moreBtn')) toggleMore(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !more.hidden) { toggleMore(false); $('#moreBtn').focus(); } });
}
function toggleMore(force) { const m = $('#more'); m.hidden = force === undefined ? !m.hidden : !force; $('#moreBtn').setAttribute('aria-expanded', String(!m.hidden)); }
let io;
function observeReveals(root) {
  const els = $$('.reveal:not(.in)', root);
  if (!('IntersectionObserver' in window) || reduced()) { els.forEach(e => e.classList.add('in')); return; }
  io = io || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12 });
  els.forEach(e => io.observe(e));
}
function route(first) {
  const id = currentId();
  VIEWS.forEach(v => { const el = $('#v-' + v.id); const on = v.id === id; if (on && el.hidden) { el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } else if (!on) el.hidden = true; });
  $$('[data-nav]').forEach(a => a.getAttribute('data-nav') === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const el = $('#v-' + id);
  document.title = (id === 'home' ? '' : el.dataset.title + ' · ') + 'Our Little World';
  scrollTo(0, 0);
  updateMini();
  if (id === 'music') refreshSongs();
  if (id === 'home') tick();
  if (id === 'story') updateStoryCounter();
  observeReveals(el);
  if (id === 'notes') renderNotes();
  if (id === 'plan') renderPlan();
  if (id === 'letters') renderLetters();
  if (!first) { const hd = $('h1', el); if (hd) hd.focus({ preventScroll: true }); }
}
function startApp() {
  if (!location.hash || !VIEWS.some(v => '#/' + v.id === location.hash)) history.replaceState(null, '', location.hash && /^#\/?\w+/.test(location.hash) && currentId() !== 'home' ? location.hash : '#/home');
  route(true); startTimer(); scheduleGhost();
}
window.addEventListener('hashchange', () => { if (appShown) { closeModal(); route(); } });

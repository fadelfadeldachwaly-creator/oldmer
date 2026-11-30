'use strict';
/* ================= MOTION: small helpers that make the site feel alive ================= */
(() => {
  if (reduced()) return;
  const fawz = () => document.documentElement.dataset.theme === 'fawzeyaa';

  /* scroll progress bar */
  const bar = h('div', { id: 'progress', 'aria-hidden': 'true' }); document.body.append(bar);
  const onScroll = () => { const m = document.documentElement.scrollHeight - innerHeight; bar.style.setProperty('--sp', m > 0 ? Math.min(1, scrollY / m) : 0); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('hashchange', () => setTimeout(onScroll, 50));

  /* floating hearts (original look) */
  const hearts = h('div', { class: 'fx-hearts', 'aria-hidden': 'true' });
  for (let i = 0; i < 14; i++) {
    const s = h('span', { text: i % 4 === 3 ? '✦' : '♡' });
    s.style.cssText = `left:${(i * 7.3 + 3) % 96}%;--s:${14 + (i * 5) % 18}px;--d:${15 + (i * 3) % 14}s;--del:${-i * 2.1}s;--x:${(i % 2 ? 1 : -1) * (18 + (i * 7) % 30)}px`;
    hearts.append(s);
  }
  document.body.prepend(hearts);

  /* DOM watcher: split the title into letters, stagger reveals, retrigger digits */
  function splitLetters(el) {
    if (el.dataset.split) return; el.dataset.split = '1';
    const text = el.textContent; el.setAttribute('aria-label', text); el.classList.add('split');
    let c = 0;
    el.replaceChildren(...text.split(' ').flatMap((w, wi, arr) => {
      const word = h('span', { style: 'display:inline-block;white-space:nowrap', 'aria-hidden': 'true' }, [...w].map(ch => { const s = h('span', { class: 'ch', text: ch }); s.style.setProperty('--c', c++); return s; }));
      return wi < arr.length - 1 ? [word, ' '] : [word];
    }));
  }
  function stagger(root) {
    root.querySelectorAll('.reveal:not([data-rd])').forEach(e => { const i = [...e.parentElement.children].filter(x => x.classList.contains('reveal')).indexOf(e); e.dataset.rd = '1'; e.style.setProperty('--rd', i % 6); });
    root.querySelectorAll('.hero h1:not([data-split])').forEach(splitLetters);
    root.querySelectorAll('.btn,.icon-btn,.preview,.track,.crate,.lcard,.date-card').forEach(e => { if (!e.matches('.play-main')) e.classList.add('ripple-host'); });
  }
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(n => { if (n.nodeType === 1) stagger(n); });
      else if (m.type === 'characterData' && m.target.parentElement && m.target.parentElement.matches('.unit b')) { const b = m.target.parentElement; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  stagger(document.body);

  /* ripple + heart/ghost burst on tap */
  document.addEventListener('pointerdown', e => {
    const t = e.target.closest('.ripple-host');
    if (t) {
      const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
      const rp = h('span', { class: 'ripple' }); rp.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      t.append(rp); setTimeout(() => rp.remove(), 750);
    }
    if (e.target.closest('.btn,.preview,.crate,.play-main,#fawzBtn,.hero h1,.timer,.hand-note')) burst(e.clientX, e.clientY);
  });
  function burst(x, y) {
    const sym = fawz() ? ['👻', '✦', '✧'] : ['♡', '♥', '✦'];
    for (let i = 0; i < 7; i++) {
      const p = h('span', { class: 'burst', text: sym[i % sym.length], 'aria-hidden': 'true' });
      const a = Math.random() * Math.PI * 2, dist = 40 + Math.random() * 60;
      p.style.cssText = `left:${x}px;top:${y}px;--s:${12 + Math.random() * 14}px;--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist - 30}px;--r:${(Math.random() - .5) * 90}deg`;
      document.body.append(p); setTimeout(() => p.remove(), 1000);
    }
  }

  /* sparkle trail + parallax (mouse only) */
  if (matchMedia('(pointer:fine)').matches) {
    let last = 0;
    addEventListener('pointermove', e => {
      document.documentElement.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3));
      document.documentElement.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3));
      const t = performance.now(); if (t - last < 55) return; last = t;
      const s = h('span', { class: 'trail', 'aria-hidden': 'true' }); s.style.left = e.clientX - 3 + 'px'; s.style.top = e.clientY - 3 + 'px';
      document.body.append(s); setTimeout(() => s.remove(), 800);
    }, { passive: true });
  }
})();

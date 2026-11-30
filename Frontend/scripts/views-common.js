'use strict';
/* ================= VIEWS ================= */
function head(eyebrow, title, lede) {
  return h('header', { class: 'view-head' }, h('p', { class: 'eyebrow', text: eyebrow }), h('h1', { tabindex: '-1', text: title }), lede ? h('p', { text: lede }) : null);
}
function polaroid(p, { tag = 'figure', cap = true, extra = '' } = {}) {
  const img = h('img', { src: media(p.src), alt: p.alt || p.caption || '', loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => { img.replaceWith(h('div', { class: 'broken-msg', text: 'This photo could not be loaded.' })); });
  return h(tag, { class: 'pol ' + extra }, img,
    cap && (p.date || p.caption) ? h('figcaption', {}, p.date ? h('span', { class: 'when', text: fmtYMD(parseYMD(p.date)) }) : null, p.caption || null) : null);
}

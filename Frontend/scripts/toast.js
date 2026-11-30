'use strict';
/* ---------- toast ---------- */
let toastTimer;
function toast(text, img) {
  const root = $('#toastRoot'); root.replaceChildren();
  const t = h('div', { class: 'toast', role: 'status', onclick: () => root.replaceChildren() }, img ? h('img', { src: media(img), alt: '' }) : null, h('span', { text }));
  root.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => root.replaceChildren(), 6500);
}

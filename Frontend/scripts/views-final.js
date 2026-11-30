'use strict';
/* ----- Final ----- */
function renderFinal() {
  const v = $('#v-final');
  const box = h('section', { class: 'final', style: `--img:url("${media(C.final.photo)}")` },
    h('div', {}, h('h1', { tabindex: '-1', text: C.final.title }), h('div', { class: 'prose' }, paras(C.final.message)), h('p', { class: 'sign', text: '— ' + C.signature }),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/home' }, 'Back to the beginning'), h('button', { class: 'btn ghost', type: 'button', onclick: replay }, 'Open the envelope again'))));
  v.replaceChildren(box);
}
function replay() { session.del('entered'); history.replaceState(null, '', '#/home'); goWelcome(); }

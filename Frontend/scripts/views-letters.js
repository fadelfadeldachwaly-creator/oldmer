'use strict';
/* ----- Open When: each of you writes sealed envelopes for the other ----- */
let lettersTab = 'inbox';
const LETTER_IDEAS = ['Open when you miss me', "Open when you're sad", 'Open when you cannot sleep', 'Open when you are happy', 'Open when you need reassurance', 'Open when you want to smile', 'Open when you feel overwhelmed', 'Open when we have a fight', 'Open when you need a laugh', 'Open on a normal Tuesday'];

/* the envelope that opens, then the paper (used by Open When AND by Notes) */
async function openEnvelope({ to, eyebrow, title, body, sign, pending, label, onOpen, onClose }) {
  const env = envelope({ to: to || '' });
  const stage = h('div', { class: 'mini-stage' }, env);
  const paper = h('article', { class: 'lpaper' },
    eyebrow ? h('p', { class: 'eyebrow', text: eyebrow }) : null, h('h2', { text: title }),
    h('div', { class: 'prose' }, body ? paras(body) : h('p', { class: 'pending', text: pending || 'This one is still being written. Come back soon ♡' })),
    body && sign ? h('p', { class: 'sign', text: sign }) : null,
    h('button', { class: 'btn ghost small', type: 'button', onclick: () => closeModal() }, 'Close'));
  let alive = true;
  openModal(h('div', { class: 'letter-flow' }, stage), { label: label || title, cls: 'modal-letter', onClose: () => { alive = false; onClose && onClose(); } });
  await wait(300); if (!alive) return;
  env.classList.add('is-open');
  await wait(1700); if (!alive) return;
  env.classList.add('away');
  await wait(500); if (!alive) return;
  stage.replaceWith(paper); onOpen && onOpen();
  $('.btn', paper).focus({ preventScroll: true });
}

async function renderLetters() {
  const v = $('#v-letters .mount'); if (!v) return;
  const head = $('#v-letters .view-head');
  if (!ME) { v.replaceChildren(h('div', { class: 'empty' }, h('p', { text: 'Log in to open your envelopes.' }))); return; }
  v.replaceChildren(h('p', { class: 'sec-sub', text: 'Getting your envelopes…' }));
  let data;
  try { data = await api('/api/letters'); } catch (e) { v.replaceChildren(h('div', { class: 'empty' }, h('p', { text: e.status === 0 ? 'Envelopes need an internet connection.' : e.message }))); return; }
  const other = data.other ? data.other.name : 'your love';
  $('p:last-child', head).textContent = lettersTab === 'inbox' ? `Envelopes ${other} wrote for you. Open the one that fits today.` : `Envelopes you wrote for ${other}. You can add more, or edit and delete yours.`;

  const tabs = h('div', { class: 'chips ltabs', role: 'tablist' },
    h('button', { class: 'chip', type: 'button', role: 'tab', 'aria-pressed': String(lettersTab === 'inbox'), onclick: () => { lettersTab = 'inbox'; renderLetters(); } }, `For me (${data.inbox.length})`),
    h('button', { class: 'chip', type: 'button', role: 'tab', 'aria-pressed': String(lettersTab === 'mine'), onclick: () => { lettersTab = 'mine'; renderLetters(); } }, `I wrote (${data.mine.length})`));

  let body;
  if (lettersTab === 'inbox') {
    body = data.inbox.length ? h('div', { class: 'lgrid' }, data.inbox.map((l, i) => {
      const b = h('button', { class: 'lcard reveal', type: 'button', 'aria-label': l.title },
        h('span', { class: 'tag', text: l.openedAt ? 'Opened' : 'New' }), envelope({ mini: true }),
        h('div', {}, h('span', { class: 'num', text: 'From ' + data.other.name }), h('h3', { text: l.title }), l.blurb ? h('p', { text: l.blurb }) : null));
      b.addEventListener('click', () => openEnvelope({ to: 'To: ' + data.me.name, eyebrow: 'From ' + data.other.name, title: l.title, body: l.body,
        sign: '— ' + (l.from === 'fadel' ? C.signature : data.other.name), label: l.title,
        pending: 'This letter is still being written. Come back soon ♡',
        onOpen: () => { if (l.body && !l.openedAt) api('/api/letters/open', { id: l.id }).then(() => { l.openedAt = Date.now(); $('.tag', b).textContent = 'Opened'; }).catch(() => {}); } }));
      return b;
    }))
      : h('div', { class: 'empty' }, h('h2', { text: 'No envelopes yet.' }), h('p', { text: `When ${other} writes you one, it will be waiting here.` }));
  } else {
    const add = h('button', { class: 'btn', type: 'button', onclick: () => editLetter(null) }, icon('mail'), 'New envelope');
    const cards = data.mine.map(l => {
      const b = h('div', { class: 'lcard mine reveal' },
        h('span', { class: 'tag', text: !l.body ? 'Empty' : l.openedAt ? 'Opened' : 'Sealed' }), envelope({ mini: true }),
        h('div', {}, h('h3', { text: l.title }), l.blurb ? h('p', { text: l.blurb }) : null,
          h('div', { class: 'row lactions' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => editLetter(l) }, l.body ? 'Edit' : 'Write it'))));
      return b;
    });
    body = h('div', {}, h('div', { class: 'row', style: 'margin-bottom:18px' }, add), cards.length ? h('div', { class: 'lgrid' }, cards) : h('div', { class: 'empty' }, h('h2', { text: 'Nothing written yet.' }), h('p', { text: 'Tap "New envelope" to write your first one.' })));
  }
  v.replaceChildren(tabs, body); observeReveals && observeReveals(v);
}

function editLetter(l) {
  const title = h('input', { type: 'text', maxlength: '120', placeholder: 'Open when…', 'aria-label': 'Envelope title' }); title.value = l ? l.title : '';
  const blurb = h('input', { type: 'text', maxlength: '160', placeholder: 'A short line on the front (optional)', 'aria-label': 'Short line' }); blurb.value = l ? l.blurb : '';
  const ta = h('textarea', { rows: '9', maxlength: '8000', placeholder: 'Write your letter…', 'aria-label': 'Letter' }); ta.value = l ? l.body : '';
  const count = h('small', { class: 'count', text: ta.value.length + ' / 8000' }); ta.addEventListener('input', () => { count.textContent = ta.value.length + ' / 8000'; });
  const ideas = !l ? h('div', { class: 'chips', 'aria-label': 'Ideas' }, LETTER_IDEAS.map(t => h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: () => { title.value = t; } }, t.replace('Open when ', '').replace('Open on ', 'on ')))) : null;
  const save = h('button', { class: 'btn', type: 'button' }, l ? 'Save changes' : 'Seal the envelope');
  const del = l ? h('button', { class: 'btn ghost small danger', type: 'button' }, 'Delete') : null;
  save.addEventListener('click', async () => {
    if (!title.value.trim()) return toast('Give the envelope a title first ♡');
    save.disabled = true;
    try { await api('/api/letters', { id: l ? l.id : undefined, title: title.value, blurb: blurb.value, body: ta.value }); closeModal(); toast('Saved ♡'); renderLetters(); }
    catch (e) { toast(e.message); save.disabled = false; }
  });
  if (del) { let sure = false; del.addEventListener('click', async () => {
    if (!sure) { sure = true; del.textContent = 'Tap again to delete'; return; }
    try { await api('/api/letters/delete', { id: l.id }); closeModal(); toast('Deleted'); renderLetters(); } catch (e) { toast(e.message); }
  }); }
  openModal(h('div', { class: 'cap-edit letter-edit' }, h('h2', { class: 'section-t', text: l ? 'Edit envelope' : 'A new envelope' }), ideas, title, blurb, ta, count, h('div', { class: 'row' }, save, del)), { label: 'Envelope editor' });
  title.focus();
}

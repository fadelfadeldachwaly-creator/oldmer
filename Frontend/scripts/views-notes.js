'use strict';
/* ----- Our Notes: you only see the notes written TO you ----- */
const fmtNoteDate = ts => new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });
async function renderNotes() {
  const v = $('#v-notes .mount'); if (!v) return;
  const lede = $('#notesLede'), title = $('#v-notes h1');
  if (!ME) { v.replaceChildren(h('div', { class: 'empty' }, h('p', { text: 'Log in to see your notes.' }))); return; }
  v.replaceChildren(h('p', { class: 'sec-sub', text: 'Opening your notes…' }));
  let data;
  try { data = await api('/api/notes'); } catch (e) { v.replaceChildren(h('div', { class: 'empty' }, h('p', { text: e.status === 0 ? 'Notes need an internet connection.' : e.message }))); return; }
  const other = data.other ? data.other.name : 'your love';
  title.textContent = `Hi ${data.me.name} ♡`; lede.textContent = `Notes ${other} wrote just for you.`;
  const ta = h('textarea', { rows: '4', maxlength: '2000', placeholder: `Write something for ${other}…`, 'aria-label': `Note for ${other}` });
  const count = h('small', { class: 'count', text: '0 / 2000' });
  const send = h('button', { class: 'btn small', type: 'button' }, icon('mail'), `Send to ${other}`);
  ta.addEventListener('input', () => { count.textContent = ta.value.length + ' / 2000'; });
  send.addEventListener('click', async () => {
    if (!ta.value.trim()) return toast('Write something first ♡');
    send.disabled = true;
    try { const r = await api('/api/notes', { body: ta.value }); ta.value = ''; count.textContent = '0 / 2000'; toast(`Sent to ${r.to} ♡`); } catch (e) { toast(e.message); }
    send.disabled = false;
  });
  const composer = h('section', { class: 'note-write reveal' }, h('h2', { class: 'section-t', text: `Write a note for ${other}` }), h('p', { class: 'sec-sub', text: `${other} will find it in their own Notes page. You will never see it here, only the notes written to you.` }), ta, h('div', { class: 'row between' }, count, send));
  const list = data.notes.length
    ? h('div', { class: 'lgrid note-envs' }, data.notes.map(n => {
        const b = h('button', { class: 'lcard note-env reveal', type: 'button', 'aria-label': `Note from ${n.from}` },
          n.read ? null : h('span', { class: 'tag', text: 'New' }), envelope({ mini: true, seal: '♡' }),
          h('div', {}, h('span', { class: 'num', text: `From ${n.from}` }), h('h3', { text: 'A note for you' }), h('p', { text: fmtNoteDate(n.at) })));
        b.addEventListener('click', () => openEnvelope({ to: 'To: ' + data.me.name, eyebrow: fmtNoteDate(n.at), title: `A note from ${n.from}`, body: n.body, sign: '— ' + n.from, label: 'Note from ' + n.from,
          onOpen: () => { if (!n.read) { n.read = true; const t = $('.tag', b); if (t) t.remove(); api('/api/notes/read', { id: n.id }).catch(() => {}); } } }));
        return b;
      }))
    : h('div', { class: 'empty' }, h('h2', { text: 'No notes for you yet.' }), h('p', { text: `When ${other} writes one, it will be waiting for you here.` }));
  v.replaceChildren(list, composer);
  observeReveals && observeReveals(v);
}

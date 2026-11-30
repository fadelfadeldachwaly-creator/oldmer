'use strict';
/* ----- Memories: a photo book. Every photo gets a page, and its caption gets the next one. ----- */
let bookView = 0;
const bookWide = () => matchMedia('(min-width: 860px)').matches;
const isVideo = p => p.type === 'video' || /\.(mp4|mov|webm)$/i.test(p.src);

function bookPages(photos) {   // list of "views": each view is [leftPage, rightPage] (wide) or [page] (narrow)
  const n = photos.length, cover = { kind: 'cover' }, end = { kind: 'end' };
  if (bookWide()) return [[null, cover], ...photos.map((p, i) => [{ kind: 'photo', p, i }, { kind: 'caption', p, i }]), [end, null]];
  return [[cover], ...photos.flatMap((p, i) => [[{ kind: 'photo', p, i }], [{ kind: 'caption', p, i }]]), [end]];
}
function pageEl(pg, side, photos) {
  if (!pg) return h('div', { class: 'bpage blank ' + side, 'aria-hidden': 'true' });
  if (pg.kind === 'cover') return h('div', { class: 'bpage cover ' + side },
    h('p', { class: 'eyebrow', text: 'Fadel & ' + (C.herName || 'Jolitaaa') }), h('h2', { text: 'Our Memories' }),
    h('p', { class: 'hand-note', text: photos.length ? `${photos.length} ${photos.length === 1 ? 'page' : 'pages'} of us` : 'Our first page is waiting' }),
    h('span', { class: 'cover-hint', text: 'Turn the page →' }));
  if (pg.kind === 'end') return h('div', { class: 'bpage end ' + side }, h('p', { class: 'hand-note', text: 'To be continued ♡' }), h('p', { class: 'sec-sub', text: 'More pages will be added soon.' }));
  const p = pg.p;
  if (pg.kind === 'photo') {
    const m = isVideo(p)
      ? h('video', { src: media(p.src), controls: true, playsinline: true, preload: 'metadata', 'aria-label': p.alt || p.caption || 'Video' })
      : h('img', { src: media(p.src), alt: p.alt || p.caption || 'A photo from our memories', decoding: 'async' });
    m.addEventListener('error', () => m.replaceWith(h('div', { class: 'broken-msg', text: 'This could not be loaded.' })));
    return h('div', { class: 'bpage photo ' + side }, h('figure', { class: 'bframe' }, h('span', { class: 'tape', 'aria-hidden': 'true' }), m), h('span', { class: 'pgno', text: String(pg.i * 2 + 1) }));
  }
  const edit = h('button', { class: 'btn ghost small', type: 'button', onclick: () => editCaption(p) }, icon('feather'), p.caption ? 'Edit caption' : 'Write a caption');
  return h('div', { class: 'bpage caption ' + side },
    p.date ? h('span', { class: 'when', text: fmtYMD(parseYMD(p.date)) }) : null,
    p.caption ? h('p', { class: 'bcap', text: p.caption }) : h('p', { class: 'bcap empty-cap', text: 'No words here yet.' }),
    p.by ? h('p', { class: 'by', text: 'added by ' + p.by }) : null,
    edit, h('span', { class: 'pgno', text: String(pg.i * 2 + 2) }));
}
function drawBook(dir) {
  const host = $('#bookHost'); if (!host) return;
  const photos = C.photos, views = bookPages(photos);
  bookView = Math.max(0, Math.min(views.length - 1, bookView));
  const v = views[bookView];
  const spread = h('div', { class: 'spread' + (v.length === 1 ? ' single' : '') + (dir ? ' turn-' + dir : '') }, ...(v.length === 2 ? [pageEl(v[0], 'l', photos), pageEl(v[1], 'r', photos)] : [pageEl(v[0], 'r', photos)]));
  host.replaceChildren(spread);
  $('#bookPrev').disabled = bookView === 0; $('#bookNext').disabled = bookView === views.length - 1;
  $('#bookPos').textContent = bookView === 0 ? 'Cover' : bookView === views.length - 1 ? 'The end' : (bookWide() ? `Spread ${bookView} of ${views.length - 2}` : `Page ${bookView} of ${views.length - 2}`);
}
function bookGo(d) { const n = bookPages(C.photos).length, t = bookView + d; if (t < 0 || t >= n) return; bookView = t; drawBook(d > 0 ? 'fwd' : 'back'); }
function bookGoToPhoto(i) { bookView = bookWide() ? i + 1 : i * 2 + 1; drawBook('fwd'); }

function renderMemories() {
  const v = $('#v-memories .mount');
  const input = h('input', { type: 'file', accept: 'image/*,video/*', multiple: true, hidden: true, id: 'photoInput' });
  const status = h('span', { class: 'up-status', id: 'upStatus', 'aria-live': 'polite' });
  const add = h('button', { class: 'btn small', type: 'button', onclick: () => input.click() }, icon('image'), 'Add photos or videos');
  input.addEventListener('change', () => { const fs = [...input.files]; input.value = ''; if (fs.length) uploadFiles(fs, status, add); });
  const prev = h('button', { class: 'btn ghost small', id: 'bookPrev', type: 'button', 'aria-label': 'Previous page', onclick: () => bookGo(-1) }, icon('left'));
  const next = h('button', { class: 'btn ghost small', id: 'bookNext', type: 'button', 'aria-label': 'Next page', onclick: () => bookGo(1) }, icon('right'));
  const host = h('div', { class: 'book-host', id: 'bookHost' });
  v.replaceChildren(h('div', { class: 'up-bar' }, add, status, input),
    h('div', { class: 'book' }, host), h('div', { class: 'book-nav' }, prev, h('span', { id: 'bookPos', 'aria-live': 'polite' }), next));
  let x0 = null;
  host.addEventListener('pointerdown', e => { if (e.target.closest('video,button')) { x0 = null; return; } x0 = e.clientX; });
  host.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 60) bookGo(dx < 0 ? 1 : -1); });
  drawBook();
}
if (!window.__bookKeys) {
  window.__bookKeys = true;
  document.addEventListener('keydown', e => {
    if (!appShown || currentId() !== 'memories' || document.querySelector('.modal') || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    if (e.key === 'ArrowRight') bookGo(1); else if (e.key === 'ArrowLeft') bookGo(-1);
  });
  matchMedia('(min-width: 860px)').addEventListener('change', () => { if ($('#bookHost')) { const wasWide = bookWide(); bookView = 0; drawBook(); void wasWide; } });
}

/* ----- adding photos and videos ----- */
const MIME_BY_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
function uploadOne(file, onProgress) {
  return new Promise((resolve, reject) => {
    const ext = (file.name.split('.').pop() || '').toLowerCase(), type = file.type || MIME_BY_EXT[ext] || 'application/octet-stream';
    const x = new XMLHttpRequest();
    x.open('POST', '/api/gallery/upload'); x.setRequestHeader('Content-Type', type);
    x.upload.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) { /* no body */ } x.status === 200 ? resolve(j.item) : reject(new Error(j.error || 'Upload failed.')); };
    x.onerror = () => reject(new Error('Cannot reach the server. Please check your connection.'));
    x.send(file);
  });
}
/* On Netlify one upload can be about 4 MB: big photos are shrunk first, videos must be short */
async function prepareFile(file) {
  const limit = (C.uploadMaxMB || 150) * 1048576;
  if (file.size <= limit * .9) return file;
  if (!/^image\//.test(file.type) || !window.createImageBitmap) throw new Error(`This file is too big. The limit is ${C.uploadMaxMB} MB.${/^video\//.test(file.type) ? ' Try a shorter video.' : ''}`);
  const bmp = await createImageBitmap(file);
  for (const [maxSide, q] of [[2400, .85], [2000, .8], [1600, .75], [1200, .7]]) {
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size <= limit * .9) return new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  }
  throw new Error(`This photo is too big even after shrinking (limit ${C.uploadMaxMB} MB).`);
}
async function uploadFiles(files, status, btn) {
  btn.disabled = true; let added = 0, last = null;
  for (let i = 0; i < files.length; i++) {
    try {
      const item = await uploadOne(await prepareFile(files[i]), f => { status.textContent = `Adding ${i + 1} of ${files.length}… ${Math.round(f * 100)}%`; });
      last = { src: item.src, type: item.type, date: item.date || '', album: '', caption: '', alt: '', id: item.id, upload: true, by: item.by };
      C.photos.push(last); added++;
    } catch (e) { toast(`${files[i].name}: ${e.message}`); }
  }
  btn.disabled = false; status.textContent = '';
  if (added) {
    toast(added === 1 ? 'Added to our book ♡' : `${added} added to our book ♡`);
    bookGoToPhoto(C.photos.length - added); setTimeout(() => editCaption(last, true), 400);
  }
}

/* ----- caption editor (also for the photos that were already in the book) ----- */
function editCaption(p, fresh) {
  const ta = h('textarea', { rows: '5', maxlength: '300', placeholder: 'Write what this moment means…', 'aria-label': 'Caption' }); ta.value = p.caption || '';
  const date = h('input', { type: 'date', 'aria-label': 'Date' }); date.value = p.date || '';
  const count = h('small', { class: 'count', text: ta.value.length + ' / 300' }); ta.addEventListener('input', () => { count.textContent = ta.value.length + ' / 300'; });
  const save = h('button', { class: 'btn', type: 'button' }, 'Save');
  const del = p.upload ? h('button', { class: 'btn ghost small danger', type: 'button' }, 'Delete') : null;
  save.addEventListener('click', async () => {
    save.disabled = true;
    try { await api('/api/gallery/caption', { src: p.src, caption: ta.value, date: date.value }); p.caption = ta.value.trim(); p.date = date.value; closeModal(); drawBook(); toast('Saved ♡'); }
    catch (e) { toast(e.message); save.disabled = false; }
  });
  if (del) { let sure = false; del.addEventListener('click', async () => {
    if (!sure) { sure = true; del.textContent = 'Tap again to delete'; return; }
    try { await api('/api/gallery/delete', { id: p.id }); C.photos.splice(C.photos.indexOf(p), 1); closeModal(); drawBook(); toast('Removed'); } catch (e) { toast(e.message); }
  }); }
  openModal(h('div', { class: 'cap-edit' }, h('h2', { class: 'section-t', text: fresh ? 'Add a caption' : 'Edit caption' }), ta, count,
    h('label', { class: 'cap-date' }, h('span', { text: 'Date' }), date), h('div', { class: 'row' }, save, del)), { label: 'Edit caption' });
  ta.focus();
}

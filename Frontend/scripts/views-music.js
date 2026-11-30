'use strict';
/* ----- Music page: vinyl player, artist crates, track list ----- */
function eqBars() { return h('span', { class: 'eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')); }
function renderMusic() {
  const v = $('#v-music .mount');
  const btn = (cls, act, label, ic) => h('button', { class: 'icon-btn ' + cls, type: 'button', 'data-pl': act, 'aria-label': label, 'aria-pressed': act === 'shuffle' || act === 'repeat' ? 'false' : undefined }, icon(ic));
  const vinyl = h('div', { class: 'record-wrap', 'aria-hidden': 'true' },
    h('div', { class: 'vinyl' }, h('div', { class: 'vinyl-label' }, ghostFill(false))),
    h('div', { class: 'tonearm' }, h('i')));
  const hero = h('section', { class: 'music-hero', 'data-playing': 'false', 'aria-label': 'Player' },
    h('div', { class: 'glow', 'aria-hidden': 'true' }),
    vinyl,
    h('div', { class: 'np' },
      h('p', { class: 'eyebrow' }, eqBars(), ' Now playing'),
      h('p', { class: 'pl-title', text: 'Nothing playing yet' }),
      h('p', { class: 'pl-artist', text: 'Pick a song below' }),
      h('div', { class: 'pl-bar' }, h('span', { class: 'pl-cur', text: '0:00' }),
        h('input', { class: 'pl-seek', type: 'range', min: '0', max: '0', step: '0.1', value: '0', 'aria-label': 'Seek' }),
        h('span', { class: 'pl-dur', text: '0:00' })),
      h('div', { class: 'pl-ctrl' },
        btn('small', 'shuffle', 'Shuffle', 'shuffle'), btn('', 'prev', 'Previous song', 'prev'),
        h('button', { class: 'icon-btn big play-main', type: 'button', 'data-pl': 'toggle', 'aria-label': 'Play' }, icon('play')),
        btn('', 'next', 'Next song', 'next'), btn('small', 'repeat', 'Repeat: off', 'repeat'))));
  v.replaceChildren(hero, h('div', { id: 'songArea' }));
  plRender();
}
async function refreshSongs() {
  const area = $('#songArea'); if (!area) return;
  if (!PL.loaded) area.replaceChildren(h('p', { class: 'sec-sub', text: 'Loading your songs…' }));
  let groups = [];
  try { groups = (await api('/api/songs')).groups; } catch (e) { area.replaceChildren(h('div', { class: 'empty' }, h('p', { text: e.message }))); return; }
  groups = groups.filter(g => g.tracks.length);
  const picks = (C.songs || []).filter(s => s.audio).map(s => ({ title: s.title, url: media(s.audio) }));
  if (picks.length) groups.unshift({ id: '_picks', name: 'Our picks', tracks: picks });
  groups.forEach(g => g.tracks.forEach(t => t.artist = g.name));
  const links = (C.songs || []).filter(s => /^https?:\/\//i.test(s.link || ''));
  PL.groups = groups; PL.loaded = true;
  if (!groups.length && !links.length) { area.replaceChildren(h('div', { class: 'empty' }, h('h2', { text: 'Our favourite songs, one memory at a time.' }), h('p', { text: 'No songs have been added yet.' }))); return; }
  if (!PL.sel || !groups.some(g => g.id === PL.sel)) PL.sel = groups[0] && groups[0].id;
  drawSongs(area, links);
}
function drawSongs(area, links) {
  const g = PL.groups.find(x => x.id === PL.sel);
  const crates = h('div', { class: 'crates', role: 'group', 'aria-label': 'Artists' }, PL.groups.map((x, n) =>
    h('button', { class: 'crate', type: 'button', style: `--n:${n}`, 'aria-pressed': String(x.id === PL.sel), onclick: () => { PL.sel = x.id; drawSongs(area, links); } },
      h('span', { class: 'crate-l', 'aria-hidden': 'true', text: x.name.trim().charAt(0).toUpperCase() }),
      h('span', { class: 'crate-n', text: x.name }), h('span', { class: 'crate-c', text: x.tracks.length === 1 ? '1 song' : x.tracks.length + ' songs' }))));
  const head = g ? h('div', { class: 'track-head' },
    h('div', {}, h('h2', { class: 'section-t', text: g.name }), h('p', { class: 'sec-sub', text: g.tracks.length === 1 ? '1 song' : g.tracks.length + ' songs' })),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', type: 'button', onclick: () => plPlay(g.tracks, 0) }, icon('play'), 'Play all'),
      h('button', { class: 'btn ghost small', type: 'button', onclick: () => { PL.shuffle = true; plPlay(g.tracks, Math.floor(Math.random() * g.tracks.length)); } }, icon('shuffle'), 'Shuffle'))) : null;
  const list = g ? h('ol', { class: 'tracks' }, g.tracks.map((t, i) => h('li', { style: `--i:${i}` },
    h('button', { class: 'track', type: 'button', 'data-url': t.url, 'aria-current': String(!!PL.queue[PL.i] && PL.queue[PL.i].url === t.url), onclick: () => plPlay(g.tracks, i) },
      h('span', { class: 'n' }, h('b', { text: String(i + 1) }), eqBars()), h('span', { class: 't', text: t.title }), h('span', { class: 'go' }, icon('play')))))) : null;
  area.replaceChildren(...[PL.groups.length ? crates : null, head, list,
    links.length ? h('div', { class: 'ext' }, h('h2', { class: 'section-t', text: 'Listen elsewhere' }), links.map(s => h('div', { class: 'ext-row' }, h('div', {}, h('h3', { text: s.title }), s.artist ? h('p', { class: 'artist', text: s.artist }) : null, s.note ? h('p', { class: 'note', text: s.note }) : null), h('a', { class: 'btn ghost small', href: s.link, target: '_blank', rel: 'noopener noreferrer' }, 'Listen ↗')))) : null].filter(Boolean));
  plRender();
}

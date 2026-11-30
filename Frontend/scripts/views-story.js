'use strict';
/* ----- Story ----- */
function decor(name) {
  const d = h('div', { class: 'decor' });
  if (name === 'france') d.append(h('span', { class: 'tricolor', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', { class: 'chapitre', text: 'Chapitre un' }));
  else if (name === 'ghost') { const g = ghostFill(false); g.style.cssText = 'width:30px;color:var(--accent)'; d.append(g); }
  else if (name === 'site') d.append(h('span', { class: 'mini-win', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), ' a birthday website for Jolen'));
  else if (name === 'heart') d.append(icon('heart'));
  else if (name === 'pen') d.append(icon('feather'));
  else return null;
  return d;
}
/* next occurrence of a special date: yearly, monthly or once */
function nextSpecial(d, today) {
  const p = parseYMD(d.date); if (!p) return null;
  const tn = dayNum(today);
  let occ = p;
  if (d.recurring === 'yearly') occ = nextOccurrence(p, today, true);
  else if (d.recurring === 'monthly') {
    let y = today.y, m = today.m;
    const mk = (yy, mm) => { const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return { y: yy, m: mm, d: Math.min(p.d, last) }; };
    occ = mk(y, m);
    if (dayNum(occ) < tn) { m++; if (m > 12) { m = 1; y++; } occ = mk(y, m); }
    if (dayNum(occ) < dayNum(p)) occ = p;
  }
  return { d, occ, days: dayNum(occ) - tn };
}
function daysTogetherText() {
  const st = new Date(C.relationship.start).getTime();
  if (isNaN(st)) return '';
  const n = Math.floor((Date.now() - st) / 864e5);
  return n < 0 ? 'Counting down to us.' : n === 0 ? 'Day one. Today ♡' : `${plural(n, 'day')} of us so far ♡`;
}
function updateStoryCounter() { const el = $('#storyDays'); if (el) el.textContent = daysTogetherText(); }
function renderStory() {
  const v = $('#v-story .mount');
  const today = todayYMD(C.relationship.timezone);
  const ahead = [...(C.dates || []), ...(C.birthdays || []).map(b => ({ recurring: 'yearly', ...b }))]
    .map(d => nextSpecial(d, today)).filter(Boolean).sort((a, b) => a.days - b.days);
  const chapNode = (c, i) => {
    const n = String(i + 1).padStart(2, '0');
    const d = parseYMD(c.date);
    const pics = (c.photos || []).map(f => {
      const found = C.photos.find(p => p.src === f);
      return polaroid({ src: f, alt: found ? found.alt : '' }, { cap: false });
    });
    return h('article', { class: 'chap reveal' + (c.open ? ' open' : '') },
      h('div', { class: 'num', 'aria-hidden': 'true', text: n }),
      h('div', { class: 'body' },
        h('p', { class: 'eyebrow', text: `Chapter ${n} — ${c.label}` }),
        decor(c.decor), h('h2', { text: c.title }),
        d ? h('span', { class: 'date', text: fmtYMD(d) }) : null,
        c.text ? h('p', { text: c.text }) : null,
        pics.length ? h('div', { class: 'pics' }, pics) : null));
  };
  const aheadNode = x => h('article', { class: 'chap ahead reveal' },
    h('div', { class: 'cal', 'aria-hidden': 'true' }, h('small', { text: mfmt.format(new Date(toUTC(x.occ))) }), h('b', { text: String(x.occ.d) })),
    h('div', { class: 'body' },
      h('p', { class: 'eyebrow', text: x.d.recurring === 'monthly' ? 'Every month' : x.d.recurring === 'yearly' ? 'Every year' : 'Coming up' }),
      h('h2', { text: x.d.title }),
      h('span', { class: 'date', text: fmtYMD(x.occ) }),
      x.d.description ? h('p', { text: x.d.description }) : null,
      h('span', { class: 'pill' + (x.days === 0 ? '' : ''), text: x.days === 0 ? 'Today ♡' : 'in ' + plural(x.days, 'day') })));
  const openIdx = C.chapters.findIndex(c => c.open);
  const cut = openIdx < 0 ? C.chapters.length : openIdx;
  const nodes = [
    ...C.chapters.slice(0, cut).map((c, i) => chapNode(c, i)),
    ...ahead.slice(0, 6).map(aheadNode),
    ...C.chapters.slice(cut).map((c, i) => chapNode(c, cut + i))
  ];
  v.replaceChildren(h('p', { class: 'story-days', id: 'storyDays', text: daysTogetherText() }), h('div', { class: 'timeline' }, nodes));
}

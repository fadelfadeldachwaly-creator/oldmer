'use strict';
/* ----- Home ----- */
let hero = {};
function renderHome() {
  const v = $('#v-home');
  const photos = (C.home.heroPhotos || []).slice(0, 2).map(f => polaroid({ src: f, alt: '' }, { cap: false }));
  const ghost = h('div', { class: 'hero-ghost', id: 'heroGhost' }); ghost.append(ghostFill(true));
  const units = ['days', 'hours', 'minutes', 'seconds'].map(u => h('div', { class: 'unit' }, h('b', { 'data-u': u, text: '0' }), h('small', { text: u })));
  const rel = parseYMD(C.relationship.start);
  const note = rel ? `Counting from ${fmtYMD(rel)}, ${C.relationship.dayLabel}.` : '';
  const previews = [
    ['story', 'Our Story', 'Every chapter and special date, in order.'],
    ['memories', 'Our Memories', 'Photographs, kept like a scrapbook.'],
    ['letters', 'Open When...', 'Letters for different kinds of days.'],
    ['music', 'Our Music', 'Songs that belong to us.'],
    ['final', 'Final Message', 'One last note, for now.']
  ].map(([id, t, d]) => {
    const vw = VIEWS.find(x => x.id === id);
    return h('a', { class: 'preview reveal', href: '#/' + id }, icon(vw.icon), h('h3', { text: t }), h('p', { text: d }), h('span', { class: 'go', text: 'Open →' }));
  });
  v.replaceChildren(
    h('div', { class: 'hero' },
      h('div', {},
        h('p', { class: 'eyebrow', text: 'Fadel & ' + C.herName }),
        h('h1', { tabindex: '-1', text: C.siteName || 'Our Little World' }),
        h('p', { class: 'greet', text: ME ? `Hi ${ME.name} ♡` : `Welcome, ${C.herName} ♡` }),
        h('p', { class: 'sub', text: C.home.subtitle }),
        h('div', { style: 'height:22px' }),
        h('section', { class: 'timer-card', 'aria-labelledby': 'timerTitle' },
          h('h2', { id: 'timerTitle', text: C.relationship.title }),
          h('div', { class: 'timer', role: 'timer' }, units),
          h('p', { class: 'timer-note hand-note', id: 'timerNote', text: note })),
        h('div', { style: 'height:22px' }),
        h('p', { class: 'note-card', text: C.home.note })),
      h('div', { class: 'hero-photos' }, photos, ghost)),
    h('section', { class: 'miss-card reveal', 'aria-label': 'Thinking of you' },
      h('div', { class: 'rs-text' }, h('p', { class: 'eyebrow', text: 'One tap' }), h('b', { class: 'rs-title', text: 'Thinking of you ♡' }), h('span', { class: 'rs-artist', id: 'missSub', text: 'Sends a little note to their Notes.' })),
      h('button', { class: 'rs-btn miss-btn', id: 'missBtn', type: 'button', 'aria-label': 'Send thinking of you', onclick: sendMiss }, icon('heart'))),
    h('a', { class: 'miss-card idea-notice reveal', id: 'ideaNotice', href: '#/plan', hidden: true },
      h('div', { class: 'rs-text' }, h('p', { class: 'eyebrow', text: 'Date Idea' }), h('b', { class: 'rs-title' }), h('span', { class: 'rs-artist', text: 'Tap to view their picks or change yours.' })),
      h('span', { class: 'rs-btn' }, icon('calendar'))),
    onThisDayCard(),
    installCard(),
    h('section', { class: 'resume-card reveal', id: 'resumeCard', 'aria-label': 'Continue listening' },
      h('div', { class: 'rs-eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      h('div', { class: 'rs-text' }, h('p', { class: 'eyebrow', text: 'Continue listening' }), h('b', { class: 'rs-title' }), h('span', { class: 'rs-artist' })),
      h('button', { class: 'rs-btn', type: 'button', onclick: resumeClick })),
    h('div', { class: 'previews' }, previews));
  updateResume(); checkIdeas();
  hero = { ghost, pups: $$('.pup', ghost) };
}
let timerId = null, prevVals = {};
function tick() {
  const start = new Date(C.relationship.start).getTime();
  const note = $('#timerNote');
  if (isNaN(start)) { if (note) note.textContent = "The start date isn't valid. Please check it in Database/data/content.json."; return; }
  const diff = Date.now() - start;
  const p = diffParts(diff);
  const title = $('#timerTitle');
  if (title) title.textContent = diff < 0 ? 'Counting down to us.' : C.relationship.title;
  for (const u of Object.keys(p)) {
    const el = $(`[data-u="${u}"]`); if (!el) continue;
    const val = String(p[u]);
    if (prevVals[u] !== val) {
      el.textContent = val;
      if (prevVals[u] !== undefined && !reduced() && el.animate) el.animate([{ transform: 'translateY(35%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-out' });
      prevVals[u] = val;
    }
  }
}
function startTimer() { stopTimer(); prevVals = {}; tick(); timerId = setInterval(() => { if (!document.hidden && currentId() === 'home') tick(); }, 1000); }
function stopTimer() { clearInterval(timerId); timerId = null; }

/* one-tap "thinking of you" note to the other person */
async function sendMiss() {
  const b = $('#missBtn'); if (!ME) return toast('Log in first ♡');
  b.disabled = true;
  try {
    const r = await api('/api/notes', { body: 'Thinking of you ♡' });
    toast(`Sent to ${r.to} ♡`); $('#missSub').textContent = `Sent to ${r.to} just now.`;
    if (b.animate && !reduced()) b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 500 });
  } catch (e) { toast(e.message); }
  setTimeout(() => { b.disabled = false; }, 4000);
}

/* "On this day": something dated that happened on this day of an earlier month or year */
function onThisDayItems() {
  const t = todayYMD(C.relationship.timezone); if (!t) return [];
  const seen = new Set(), out = [];
  const src = [
    ...(C.chapters || []).filter(c => c.date).map(c => ({ date: c.date, text: c.title, kind: 'chapter' })),
    ...(C.dates || []).map(d => ({ date: d.date, text: d.title, kind: 'date' })),
    ...(C.birthdays || []).map(d => ({ date: d.date, text: d.title, kind: 'date' })),
    ...(C.photos || []).filter(p => p.date).map(p => ({ date: p.date, text: p.caption ? 'A photo: ' + p.caption : 'A photo we kept', kind: 'photo' }))
  ];
  for (const s of src) {
    const p = parseYMD(s.date); if (!p || p.d !== t.d) continue;
    const months = (t.y - p.y) * 12 + (t.m - p.m); if (months <= 0) continue;
    if (s.kind !== 'photo') { if (seen.has(s.date)) continue; seen.add(s.date); }
    out.push({ months, text: s.text });
  }
  return out.sort((a, b) => b.months - a.months).slice(0, 3);
}
function onThisDayCard() {
  const items = onThisDayItems(); if (!items.length) return null;
  const ago = m => m % 12 === 0 ? plural(m / 12, 'year') + ' ago' : m < 12 ? plural(m, 'month') + ' ago' : `${plural(Math.floor(m / 12), 'year')} and ${plural(m % 12, 'month')} ago`;
  return h('section', { class: 'otd-card reveal', 'aria-label': 'On this day' }, h('p', { class: 'eyebrow', text: 'On this day' }),
    ...items.map(i => h('p', { class: 'otd-line' }, h('b', { text: ago(i.months) + ': ' }), i.text)));
}

/* "Add to home screen" */
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installCard() {
  if (isStandalone() || local.get('installHide') === '1') return null;
  const box = h('section', { class: 'install-card reveal', 'aria-label': 'Add to home screen', hidden: true });
  const hide = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Hide', onclick: () => { local.set('installHide', '1'); box.hidden = true; } }, icon('x'));
  const body = h('div', { class: 'rs-text' }, h('p', { class: 'eyebrow', text: 'Make it an app' }), h('b', { class: 'rs-title', text: 'Add to home screen' }));
  const act = h('div', { class: 'install-act' });
  box.append(body, act, hide);
  const refresh = () => {
    act.replaceChildren();
    if (installPrompt) {
      act.append(h('button', { class: 'btn small', type: 'button', onclick: async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; box.hidden = true; } }, 'Install'));
      box.hidden = false;
    } else if (isIOS()) {
      body.append(h('span', { class: 'rs-artist', text: 'In Safari tap Share, then "Add to Home Screen".' })); box.hidden = false;
    }
  };
  refresh(); document.addEventListener('olw-installable', refresh);
  return box;
}

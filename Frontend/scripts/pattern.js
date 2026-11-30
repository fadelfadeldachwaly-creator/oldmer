'use strict';
/* ================= PATTERN LOCK =================
   3x3 dots numbered 0..8 (left to right, top to bottom). At least 4 dots.
   Saved on the server (Database/passwords/pattern.json + pattern.png) and, as a light copy, on this device. */
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const DOT = i => ({ x: 50 + (i % 3) * 100, y: 50 + Math.floor(i / 3) * 100 });

/* ----- the pad ----- */
function createPad(host, onDone) {
  const wrap = h('div', { class: 'pad', tabindex: '0', role: 'application', 'aria-label': 'Pattern pad. Drag across the dots. With a keyboard: arrow keys move, space picks a dot, enter finishes.' });
  const svg = svgEl('svg', { viewBox: '0 0 300 300', 'aria-hidden': 'true' });
  const path = svgEl('polyline', { class: 'path', points: '' }), tail = svgEl('line', { class: 'tail', x1: 0, y1: 0, x2: 0, y2: 0, visibility: 'hidden' });
  const dots = [];
  for (let i = 0; i < 9; i++) {
    const { x, y } = DOT(i), g = svgEl('g');
    g.append(svgEl('circle', { class: 'halo', cx: x, cy: y, r: 30 }), svgEl('circle', { class: 'ring', cx: x, cy: y, r: 22 }), svgEl('circle', { class: 'dot', cx: x, cy: y, r: 7 }));
    dots.push(g);
  }
  svg.append(path, tail, ...dots); wrap.append(svg); host.replaceChildren(wrap);
  let seq = [], drawing = false, kb = 0, disabled = false;
  const redraw = () => {
    path.setAttribute('points', seq.map(i => { const d = DOT(i); return d.x + ',' + d.y; }).join(' '));
    dots.forEach((g, i) => { g.classList.toggle('on', seq.includes(i)); g.classList.toggle('kb', document.activeElement === wrap && i === kb); });
  };
  const toLocal = e => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 300, y: (e.clientY - r.top) / r.height * 300 }; };
  const nearest = pt => { for (let i = 0; i < 9; i++) { const d = DOT(i); if (Math.hypot(d.x - pt.x, d.y - pt.y) < 36) return i; } return -1; };
  function add(i) {
    if (seq.includes(i)) return;
    if (seq.length) {                               // passing over a dot in a straight line picks it up too
      const a = seq[seq.length - 1], ca = a % 3, ra = Math.floor(a / 3), cb = i % 3, rb = Math.floor(i / 3);
      if ((ca + cb) % 2 === 0 && (ra + rb) % 2 === 0) { const mid = ((ra + rb) / 2) * 3 + (ca + cb) / 2; if (mid !== a && mid !== i && !seq.includes(mid)) seq.push(mid); }
    }
    seq.push(i); if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* ignore */ } redraw();
  }
  wrap.addEventListener('pointerdown', e => {
    if (disabled) return; e.preventDefault(); wrap.setPointerCapture(e.pointerId);
    api.reset(); drawing = true; const i = nearest(toLocal(e)); if (i >= 0) add(i);
  });
  wrap.addEventListener('pointermove', e => {
    if (!drawing) return; const pt = toLocal(e), i = nearest(pt); if (i >= 0) add(i);
    if (seq.length) { const d = DOT(seq[seq.length - 1]); tail.setAttribute('x1', d.x); tail.setAttribute('y1', d.y); tail.setAttribute('x2', pt.x); tail.setAttribute('y2', pt.y); tail.setAttribute('visibility', 'visible'); }
  });
  const end = () => { if (!drawing) return; drawing = false; tail.setAttribute('visibility', 'hidden'); if (seq.length) onDone(seq.slice()); };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
  wrap.addEventListener('keydown', e => {
    if (disabled) return;
    const mv = { ArrowLeft: kb % 3 ? -1 : 0, ArrowRight: kb % 3 < 2 ? 1 : 0, ArrowUp: kb > 2 ? -3 : 0, ArrowDown: kb < 6 ? 3 : 0 }[e.key];
    if (mv !== undefined) { e.preventDefault(); kb += mv; redraw(); }
    else if (e.key === ' ') { e.preventDefault(); add(kb); }
    else if (e.key === 'Enter') { e.preventDefault(); if (seq.length) onDone(seq.slice()); }
    else if (e.key === 'Escape') api.reset();
  });
  wrap.addEventListener('focus', redraw); wrap.addEventListener('blur', redraw);
  const api = {
    reset() { seq = []; wrap.classList.remove('bad', 'good'); path.setAttribute('points', ''); redraw(); },
    bad() { wrap.classList.remove('good'); wrap.classList.remove('bad'); void wrap.offsetWidth; wrap.classList.add('bad'); setTimeout(() => api.reset(), 650); },
    good() { wrap.classList.add('good'); },
    disable(on) { disabled = on; wrap.classList.toggle('off', on); wrap.tabIndex = on ? -1 : 0; },
    focus() { wrap.focus({ preventScroll: true }); }
  };
  return api;
}

/* ----- the copy kept on this device (so it also opens without internet) ----- */
function patHash(seq) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; const s = 'olw-pattern:' + seq.join(''); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }
const patDevice = { has: () => !!local.get('pat'), save: seq => local.set('pat', patHash(seq)), ok: seq => local.get('pat') === patHash(seq) };

/* ----- auto-lock ----- */
const autolockMin = () => { const v = local.get('autolock'); return v === null || v === undefined ? 5 : +v; };
const touchActive = () => local.set('lastActive', String(Date.now()));
function awayTooLong() { const last = +local.get('lastActive'); const m = autolockMin(); return !!last && m > 0 && Date.now() - last > m * 60000; }
setInterval(() => { if (appShown && !document.hidden) touchActive(); }, 15000);
addEventListener('pagehide', touchActive);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { touchActive(); return; }
  if (appShown && SERVER.patternSet && awayTooLong()) lock(true); else if (appShown) touchActive();
});

/* ----- the screen ----- */
let SERVER = {};
let pad = null, countdown = null;
function showPattern(mode, opts = {}) {
  show('pattern');
  clearInterval(countdown);
  const title = $('#patTitle'), prompt = $('#patPrompt'), msg = $('#patMsg'), alt = $('#patAlt'), skip = $('#patSkip');
  alt.hidden = skip.hidden = true; msg.textContent = '';
  const S = { step: mode === 'change' && SERVER.via !== 'p' && SERVER.user && SERVER.user.patternSet ? 'current' : (mode === 'create' || mode === 'change' ? 'new' : 'unlock'), first: null, current: null, localFails: 0 };
  const say = (t, ok) => { msg.textContent = t || ''; msg.classList.toggle('ok', !!ok); };
  const texts = {
    unlock: ['Welcome back', 'Draw your pattern to come in.'],
    current: ['Your current pattern', 'Draw it first, so I know it is you.'],
    new: [mode === 'change' ? 'A new pattern' : 'Make it yours', 'Connect at least 4 dots. This will be your key.'],
    confirm: ['Once more', 'Draw the same pattern again to confirm.']
  };
  const setStep = s => { say(''); S.step = s; title.textContent = texts[s][0]; prompt.textContent = texts[s][1]; };
  setStep(S.step);
  if (mode === 'offline') prompt.textContent = 'You are offline. Draw your pattern to open the saved world.';
  const lockFor = secs => {
    pad.disable(true); let left = secs;
    const tick = () => { say(`Too many wrong tries. Try again in ${left} seconds.`); if (left-- <= 0) { clearInterval(countdown); pad.disable(false); say(''); } };
    clearInterval(countdown); tick(); countdown = setInterval(tick, 1000);
  };
  const fail = (t) => { say(t); pad.bad(); };
  const finish = async () => { // after a successful create/change
    patDevice.save(S.first); touchActive(); SERVER.patternSet = true; if (SERVER.user) SERVER.user.patternSet = true;
    if (mode === 'change') { show('app'); route(); startTimer(); scheduleGhost(); toast('Your new pattern is saved ♡'); }
    else await enterFlow();
  };
  pad = createPad($('#padHost'), async seq => {
    if (seq.length < 4) return fail('Connect at least 4 dots.');
    try {
      if (S.step === 'unlock') {
        if (mode === 'offline') {
          if (patDevice.ok(seq)) { pad.good(); await wait(250); return enterFlow(); }
          if (++S.localFails >= 5) { S.localFails = 0; lockFor(30); pad.bad(); return; }
          return fail('Not the right pattern. Try again ♡');
        }
        const r = await api('/api/pattern', { pattern: seq }); pad.good(); patDevice.save(seq); touchActive(); SERVER.patternSet = true;
        try { SERVER = await api('/api/status'); ME = SERVER.user; } catch (e) { /* ignore */ }
        await wait(250); toast(`Hi ${r.name} ♡`); return enterFlow();
      }
      if (S.step === 'current') {
        await api('/api/pattern', { pattern: seq }); S.current = seq; pad.good(); await wait(250); pad.reset(); setStep('new'); return;
      }
      if (S.step === 'new') { S.first = seq; pad.good(); await wait(250); pad.reset(); setStep('confirm'); return; }
      if (S.step === 'confirm') {
        if (seq.join() !== S.first.join()) { S.first = null; setStep('new'); return fail('Those did not match. Start again.'); }
        await api('/api/pattern/set', { pattern: S.first, current: S.current || undefined });
        pad.good(); await wait(300); return finish();
      }
    } catch (err) {
      if (err.status === 429 && err.data && err.data.retryAfter) { pad.bad(); return lockFor(err.data.retryAfter); }
      fail(err.status === 0 ? 'No connection. Please try again.' : err.message);
    }
  });
  if (mode === 'unlock') { alt.textContent = 'Use the password instead'; alt.hidden = false; alt.onclick = () => show('gate'); }
  if (mode === 'create') { skip.textContent = 'Not now'; skip.hidden = false; skip.onclick = () => enterFlow(); }
  if (mode === 'change') { skip.textContent = 'Cancel'; skip.hidden = false; skip.onclick = () => { show('app'); route(); startTimer(); scheduleGhost(); }; }
  setTimeout(() => pad.focus(), 60);
}

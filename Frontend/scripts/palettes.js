'use strict';
/* ================= COLOUR PALETTES + the special Winter theme ================= */
const PALETTES = [
  { id: 'rose', name: 'Cream & Rose', dots: ['#f4ece0', '#8e2f45', '#c58b78'], bg: '#f4ece0' },
  { id: 'lavender', name: 'Lavender', dots: ['#f1ecf8', '#6d4bb8', '#a58be0'], bg: '#f1ecf8' },
  { id: 'sky', name: 'Sky', dots: ['#eaf3f9', '#2d6fa6', '#7fb4dc'], bg: '#eaf3f9' },
  { id: 'mint', name: 'Mint', dots: ['#ecf5ee', '#2f7a56', '#85bf9f'], bg: '#ecf5ee' },
  { id: 'peach', name: 'Sunset', dots: ['#fdeee3', '#d1603a', '#f0a07c'], bg: '#fdeee3' },
  { id: 'midnight', name: 'Midnight', dots: ['#0f1726', '#8dbbff', '#4f80d8'], bg: '#0f1726' },
  { id: 'winter', name: 'Winter', dots: ['#e8f0f8', '#c0272d', '#2f7d4f'], bg: '#e8f0f8', special: true }
];
const currentPalette = () => document.documentElement.getAttribute('data-palette') || 'rose';
function paletteBg() { const p = PALETTES.find(x => x.id === currentPalette()) || PALETTES[0]; return p.bg; }
function applyPalette(id) {
  if (!PALETTES.some(p => p.id === id)) id = 'rose';
  const html = document.documentElement;
  if (!reduced()) { html.classList.add('theme-animating'); clearTimeout(applyPalette.t); applyPalette.t = setTimeout(() => html.classList.remove('theme-animating'), 800); }
  id === 'rose' ? html.removeAttribute('data-palette') : html.setAttribute('data-palette', id);
  local.set('palette', id);
  const m = document.querySelector('meta[name="theme-color"]'); if (m && currentTheme() !== 'fawzeyaa') m.setAttribute('content', paletteBg());
  updateWinter();
}

/* ----- Winter: falling snow, twinkling lights, and a snowman who pops up to say hi ----- */
let winterOn = false, snowmanTimer, snowmanHide, snowmanEl = null;
const SNOW_WORDS = ['Brrr! Stay warm, you two ♡', 'Merry Christmas! 🎄', 'Snow day! Let us stay in.', 'I am made of snow and love ♡', 'Hot chocolate for two?', 'Cold outside, warm with you ♡'];
function snowmanSVG() {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 120 170'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <ellipse cx="60" cy="164" rx="46" ry="5" fill="rgba(60,90,130,.18)"/>
    <circle cx="60" cy="122" r="38" fill="#fff" stroke="#c9dcee" stroke-width="2"/>
    <circle cx="60" cy="68" r="28" fill="#fff" stroke="#c9dcee" stroke-width="2"/>
    <g class="sm-arm-l"><path d="M34 100 L8 86 M16 90 L10 78 M16 90 L6 92" stroke="#7a4a2a" stroke-width="4" stroke-linecap="round" fill="none"/></g>
    <g class="sm-arm-r"><path d="M86 100 L112 86 M104 90 L110 78 M104 90 L114 92" stroke="#7a4a2a" stroke-width="4" stroke-linecap="round" fill="none"/></g>
    <rect x="40" y="30" width="40" height="8" rx="3" fill="#2a2a33"/><rect x="47" y="12" width="26" height="22" rx="3" fill="#2a2a33"/><rect x="47" y="27" width="26" height="5" fill="#c0272d"/>
    <circle cx="51" cy="64" r="3.2" fill="#2a2a33"/><circle cx="69" cy="64" r="3.2" fill="#2a2a33"/>
    <path d="M60 70 L82 74 L60 78 Z" fill="#f08a2c"/>
    <path d="M50 78 Q60 86 70 78" stroke="#2a2a33" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="44" cy="74" r="5" fill="#ffb3b8" opacity=".6"/><circle cx="76" cy="74" r="5" fill="#ffb3b8" opacity=".6"/>
    <path d="M36 90 Q60 104 84 90 L84 99 Q60 113 36 99 Z" fill="#c0272d"/><path d="M76 98 L84 128 L94 126 L86 96 Z" fill="#a31e24"/>
    <circle cx="60" cy="118" r="3.5" fill="#2a2a33"/><circle cx="60" cy="132" r="3.5" fill="#2a2a33"/><circle cx="60" cy="146" r="3.5" fill="#2a2a33"/>`;
  return svg;
}
function hideSnowman(poof) {
  clearTimeout(snowmanHide); if (!snowmanEl) return;
  const el = snowmanEl; snowmanEl = null; el.classList.remove('in'); el.classList.toggle('poof', !!poof); setTimeout(() => el.remove(), 700);
}
function showSnowman() {
  hideSnowman();
  const bubble = h('span', { class: 'sm-say', text: SNOW_WORDS[Math.floor(Math.random() * SNOW_WORDS.length)] });
  const el = h('button', { class: 'snowman', type: 'button', 'aria-label': 'A snowman says hi. Tap to send him off.' }, bubble);
  el.append(snowmanSVG());
  const left = Math.random() < .5; el.classList.add(left ? 'sm-left' : 'sm-right');
  el.addEventListener('click', () => { hideSnowman(true); burstSnow(el); });
  document.body.append(el); snowmanEl = el; void el.offsetWidth; el.classList.add('in');
  snowmanHide = setTimeout(() => hideSnowman(false), 6000);
}
function burstSnow(from) {
  const r = from.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const f = h('span', { class: 'snowpuff' }); f.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--dx:${(Math.random() - .5) * 220}px;--dy:${-40 - Math.random() * 140}px`;
    document.body.append(f); setTimeout(() => f.remove(), 1000);
  }
}
function queueSnowman(soon) {
  clearTimeout(snowmanTimer); if (!winterOn) return;
  snowmanTimer = setTimeout(() => { if (appShown && !document.hidden && !modalState) showSnowman(); queueSnowman(false); }, soon ? 2200 : 22000 + Math.random() * 30000);
}
function buildWinterLayer() {
  if ($('#winter')) return;
  const w = h('div', { id: 'winter', class: 'winter', 'aria-hidden': 'true' });
  const lights = h('div', { class: 'xlights' });
  const cols = ['#e5383b', '#2f9e5f', '#f4c542', '#4aa3e8'];
  for (let i = 0; i < 18; i++) { const b = h('i'); b.style.cssText = `--c:${cols[i % 4]};--d:${(i % 5) * .35}s`; lights.append(b); }
  w.append(lights);
  for (let i = 0; i < 46; i++) {
    const s = h('span', { class: 'flake' }); const size = 3 + Math.random() * 7;
    s.style.cssText = `left:${Math.random() * 100}%;--sz:${size}px;--dur:${7 + Math.random() * 9}s;--del:${-Math.random() * 14}s;--sway:${(Math.random() - .5) * 90}px;--op:${.45 + Math.random() * .5}`;
    w.append(s);
  }
  w.append(h('div', { class: 'snowground' }));
  document.body.append(w);
}
function updateWinter() {
  const on = currentPalette() === 'winter' && currentTheme() !== 'fawzeyaa';
  document.documentElement.classList.toggle('winter-on', on);
  if (on === winterOn) { if (on) queueSnowman(false); return; }
  winterOn = on;
  if (on) { buildWinterLayer(); queueSnowman(true); } else { const w = $('#winter'); if (w) w.remove(); clearTimeout(snowmanTimer); hideSnowman(false); }
}
updateWinter();

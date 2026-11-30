'use strict';
/* ----- Settings: pattern, offline downloads, look & feel, lock ----- */
function setCalm(on) { document.documentElement.classList.toggle('calm', on); local.set('calm', on ? '1' : '0'); }
let ghostOn = local.get('ghostVisits') !== '0';
function updateGhostNote() { /* the switch in Settings has its own caption */ }
function setGhostVisits(on) { ghostOn = on; local.set('ghostVisits', on ? '1' : '0'); updateGhostNote(); scheduleGhost(); }
function settingSwitch(label, note, checked, onChange) {
  const sw = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(checked) }, h('span', { class: 'tr' }), h('span', {}, label, note ? h('small', { text: note }) : null));
  sw.addEventListener('click', () => { const on = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(on)); onChange(on); });
  return sw;
}
function card(title, sub, ...kids) { return h('section', { class: 'set-card reveal' }, h('h2', { class: 'section-t', text: title }), sub ? h('p', { class: 'sec-sub', text: sub }) : null, ...kids); }

function renderSettings() {
  const v = $('#v-settings .mount');

  /* --- account --- */
  const acctCard = card('Your account', ME ? `Logged in as ${ME.name} (${ME.email}).` : 'Not logged in.', h('p', { class: 'set-note', text: 'You only see the notes written to you, and your pattern belongs to your account.' }),
    h('div', { class: 'row' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => lock(false) }, 'Log out')));

  /* --- pattern --- */
  const patNote = h('p', { class: 'set-note', id: 'patState' });
  const patBtn = h('button', { class: 'btn small', type: 'button', onclick: async () => { try { SERVER = await api('/api/status'); } catch (e) { return toast('You need to be online to change the pattern.'); } showPattern('change'); } }, (SERVER.user && SERVER.user.patternSet) ? 'Change pattern' : 'Create a pattern');
  const patCard = card('Unlock pattern', 'Draw your pattern instead of typing a password.', patNote, h('div', { class: 'row' }, patBtn));
  const refreshPat = () => { patNote.textContent = (SERVER.user && SERVER.user.patternSet) ? '✓ Your pattern is saved on this device and in the database.' : 'No pattern yet. Make one and the password is only needed once.'; patBtn.textContent = (SERVER.user && SERVER.user.patternSet) ? 'Change pattern' : 'Create a pattern'; };
  refreshPat(); patCard.addEventListener('click', refreshPat);

  /* --- offline downloads --- */
  const state = h('p', { class: 'set-note', id: 'offState', 'aria-live': 'polite' });
  const bar = h('div', { class: 'dl-bar', hidden: true }, h('i'));
  const dlBtn = h('button', { class: 'btn small', type: 'button' }, icon('download'), 'Download for offline');
  const stopBtn = h('button', { class: 'btn ghost small', type: 'button', hidden: true }, 'Cancel');
  const rmBtn = h('button', { class: 'btn ghost small', type: 'button', hidden: true }, 'Remove downloads');
  const installBtn = h('button', { class: 'btn ghost small', type: 'button', hidden: true }, 'Install the app');
  let ctl = null;
  async function refreshOff() {
    if (!OFFLINE.supported) { state.textContent = 'This browser cannot save things for offline. Try Chrome, Safari or Edge.'; dlBtn.disabled = true; return; }
    const s = await OFFLINE.summary();
    state.textContent = s.count ? `✓ ${s.count} files saved in the app (${OFFLINE.fmt(s.bytes)}). Photos and songs open without internet.` : 'Nothing downloaded yet. Everything is saved inside the app, not in your files or photos.';
    rmBtn.hidden = !s.count;
    dlBtn.lastChild.textContent = s.count ? 'Update downloads' : 'Download for offline';
  }
  dlBtn.addEventListener('click', async () => {
    ctl = new AbortController(); dlBtn.disabled = true; stopBtn.hidden = false; rmBtn.hidden = true; bar.hidden = false;
    try {
      const r = await OFFLINE.download(p => { bar.firstChild.style.width = (p.total ? p.done / p.total * 100 : 0) + '%'; state.textContent = `Saving ${p.done} of ${p.total} · ${OFFLINE.fmt(p.bytes)}${p.failed ? ` · ${p.failed} skipped` : ''}`; }, ctl.signal);
      toast(r.cancelled ? 'Download stopped.' : r.failed ? `Saved, but ${r.failed} files could not be downloaded.` : 'All saved. You can open it offline ♡');
    } catch (e) { toast(e.message || 'The download did not finish.'); }
    bar.hidden = true; stopBtn.hidden = true; dlBtn.disabled = false; refreshOff();
  });
  stopBtn.addEventListener('click', () => ctl && ctl.abort());
  rmBtn.addEventListener('click', async () => { await OFFLINE.remove(); toast('Downloads removed.'); refreshOff(); });
  installBtn.addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; installBtn.hidden = true; });
  const showInstall = () => { installBtn.hidden = !installPrompt; };
  document.addEventListener('olw-installable', showInstall); showInstall();
  const offCard = card('Offline downloads', 'Like downloads in a music app: save the photos and songs inside the app so they open without internet.', state, bar, h('div', { class: 'row' }, dlBtn, stopBtn, rmBtn, installBtn));
  refreshOff();

  /* --- look & feel --- */
  const swatches = h('div', { class: 'palettes', role: 'radiogroup', 'aria-label': 'Colours' }, PALETTES.map(p => {
    const b = h('button', { class: 'palette', type: 'button', role: 'radio', 'aria-checked': String(currentPalette() === p.id), title: p.name },
      h('span', { class: 'pal-dots', 'aria-hidden': 'true' }, p.dots.map(c => { const d = h('i'); d.style.background = c; return d; })),
      h('span', { class: 'pal-name', text: (p.special ? '❄️ ' : '') + p.name }), p.special ? h('small', { text: 'Special' }) : null);
    b.addEventListener('click', () => {
      applyPalette(p.id);
      $$('.palette', swatches).forEach(x => x.setAttribute('aria-checked', String(x === b)));
      toast(p.id === 'winter' ? '❄️ Winter is here. Wait for the snowman ♡' : p.name + ' ♡');
    });
    return b;
  }));
  const lookCard = card('Look & feel', null,
    h('p', { class: 'set-label', text: 'Colours' }), swatches,
    h('div', { class: 'stack' },
      settingSwitch('Fawzeyaa mode', 'The ghost theme, everywhere.', currentTheme() === 'fawzeyaa', on => setTheme(on ? 'fawzeyaa' : 'default')),
      settingSwitch('Let Fawzeyaa pop by', 'She peeks in now and then in Fawzeyaa mode.', ghostOn, setGhostVisits),
      settingSwitch('Calm mode', 'Turns the floating hearts, sparkles and other animations off.', local.get('calm') === '1', on => { setCalm(on); if (on) toast('Calm mode is on.'); else location.reload(); })));

  /* --- lock --- */
  const sel = h('select', { id: 'autolock', 'aria-label': 'Lock automatically' }, [['0', 'Never'], ['1', 'After 1 minute away'], ['5', 'After 5 minutes away'], ['15', 'After 15 minutes away'], ['30', 'After 30 minutes away']].map(([val, t]) => h('option', { value: val, text: t })));
  sel.value = String(autolockMin()); if (sel.value !== String(autolockMin())) sel.value = '5';
  sel.addEventListener('change', () => { local.set('autolock', sel.value); toast(sel.value === '0' ? 'Auto-lock is off.' : 'Locks itself ' + sel.options[sel.selectedIndex].text.toLowerCase() + '.'); });
  const lockCard = card('Lock', 'Close the world so only your pattern opens it.',
    h('label', { class: 'set-field' }, h('span', { text: 'Lock automatically' }), sel),
    h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: () => lock(true) }, icon('lock'), 'Lock now')));

  v.replaceChildren(acctCard, patCard, offCard, lookCard, lockCard);
}

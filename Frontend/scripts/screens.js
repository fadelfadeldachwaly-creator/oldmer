'use strict';
/* ---------- envelope component ---------- */
function envelope({ to, button, mini, seal = '♡' }) {
  const el = h(button ? 'button' : 'div', { class: 'env' + (mini ? ' env-mini' : ''), type: button ? 'button' : null },
    h('span', { class: 'env-body' },
      h('span', { class: 'env-back' }), h('span', { class: 'env-paper' }), h('span', { class: 'env-front' }),
      h('span', { class: 'env-flap' }), to ? h('span', { class: 'env-to', text: to }) : null,
      h('span', { class: 'seal', text: seal })));
  return el;
}

/* ================= SCREENS ================= */
const screens = { gate: $('#gate'), login: $('#loginScreen'), pattern: $('#patternScreen'), app: $('#app') };
function show(name) {
  for (const [k, el] of Object.entries(screens)) { el.hidden = k !== name; el.classList.remove('out'); }
  appShown = name === 'app';
  if (name !== 'app') { stopTimer(); stopGhosts(); }
}

/* ----- gate ----- */
function setupGate(info) {
  $('#gateTitle').textContent = info.title || 'A private little world';
  $('#gatePrompt').textContent = info.prompt || 'Type the password to come in.';
  $('#gateHint').textContent = info.hint || '';
  const input = $('#gateInput');
  $('#gateShow').addEventListener('click', e => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    e.currentTarget.textContent = showing ? 'Show' : 'Hide';
    e.currentTarget.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });
  $('#gateForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('#gateForm .btn'); btn.disabled = true;
    try {
      await api('/api/gate', { password: input.value });
      input.value = ''; $('#gateMsg').textContent = '';
      await afterPassword();
    } catch (err) {
      $('#gateMsg').textContent = err.message;
      const card = $('.gate-card'); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      input.select();
    }
    btn.disabled = false;
  });
}

/* No welcome envelope any more: after logging in we go straight into the world. */
async function enterWorld() { session.set('entered', '1'); show('app'); startApp(); }
function goWelcome() { enterWorld(); }

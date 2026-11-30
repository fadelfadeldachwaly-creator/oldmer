'use strict';
/* ================= LOG IN =================
   Only the two allowed emails. First time: choose a password. Later: email + password. Whoever logs in is greeted by name and sees only the notes written TO them. */
function showLogin(startEmail) {
  show('login');
  const fields = $('#logFields'), msg = $('#logMsg'), links = $('#logLinks'), form = $('#loginForm');
  let email = startEmail || '', name = '';
  const say = (t, ok) => { msg.textContent = t || ''; msg.classList.toggle('ok', !!ok); };
  const input = (type, ph, extra = {}) => h('div', { class: 'field' }, h('input', { type, placeholder: ph, autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', 'aria-label': ph, ...extra }));
  const link = (text, fn) => h('button', { type: 'button', class: 'linkbtn', text, onclick: fn });
  let onSubmit = () => {};
  form.onsubmit = e => { e.preventDefault(); onSubmit(); };
  async function run(btn, fn) {
    btn.disabled = true; say('');
    try { await fn(); } catch (err) { say(err.status === 0 ? 'No connection. Please try again.' : err.message); }
    btn.disabled = false;
  }
  function render(title, prompt, ...kids) {
    $('#logTitle').textContent = title; $('#logPrompt').textContent = prompt; say('');
    fields.replaceChildren(...kids.filter(Boolean)); links.replaceChildren();
    const f = fields.querySelector('input'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 50);
  }
  function stepEmail() {
    const em = input('email', 'Your email', { autocomplete: 'email', inputmode: 'email', value: email });
    const go = h('button', { class: 'btn', type: 'submit', text: 'Continue' });
    render('Who is it?', 'Only the two of us can log in.', em, go);
    onSubmit = () => run(go, async () => {
      email = em.querySelector('input').value.trim().toLowerCase(); if (!email) return say('Type your email first.');
      const r = await api('/api/auth/check', { email }); name = r.name;
      r.step === 'login' ? stepLogin() : stepSignup();
    });
  }
  function stepLogin() {
    const pw = input('password', 'Password', { autocomplete: 'current-password' });
    const go = h('button', { class: 'btn', type: 'submit', text: 'Log in' });
    render(`Hi ${name}`, 'Type your password to come in.', pw, go);
    links.append(link('Use a different email', stepEmail));
    onSubmit = () => run(go, async () => { await api('/api/auth/login', { email, password: pw.querySelector('input').value }); await done(); });
  }
  function stepSignup() {
    const pw = input('password', 'Choose a password (6+ characters)', { autocomplete: 'new-password' }), pw2 = input('password', 'Type it again', { autocomplete: 'new-password' });
    const go = h('button', { class: 'btn', type: 'submit', text: 'Create my account' });
    render(`Hi ${name}`, 'First time here. Choose a password for your account.', pw, pw2, go);
    links.append(link('Use a different email', stepEmail));
    onSubmit = () => run(go, async () => {
      const a = pw.querySelector('input').value, b = pw2.querySelector('input').value;
      if (a.length < 6) return say('Choose a password with at least 6 characters.');
      if (a !== b) return say('The two passwords are different.');
      await api('/api/auth/signup', { email, password: a }); await done();
    });
  }
  async function done() { toast(`Hi ${name} ♡`); await afterLogin(); }
  stepEmail();
}

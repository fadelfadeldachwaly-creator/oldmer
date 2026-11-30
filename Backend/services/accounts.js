'use strict';
/* Accounts for the two people who may log in.
   Saved in Database/passwords/accounts.json. Passwords are readable on purpose (owner's choice). */
const fs = require('node:fs');
const path = require('node:path');

function loadPeople(file, env) {
  let people = [];
  try { people = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* none */ }
  if (env.FADEL_EMAIL) { const p = people.find(x => x.key === 'fadel'); if (p) p.email = env.FADEL_EMAIL; }
  if (env.JOLENE_EMAIL) { const p = people.find(x => x.key === 'jolene'); if (p) p.email = env.JOLENE_EMAIL; }
  return people.map(p => ({ ...p, email: String(p.email).trim().toLowerCase() }));
}

function createAccounts(dir, people) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'accounts.json');
  let accounts = {};
  try { for (const a of JSON.parse(fs.readFileSync(file, 'utf8')).accounts || []) accounts[a.email] = a; } catch (e) { /* first run */ }
  const save = () => {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ note: 'Only the two allowed emails can have an account. Passwords are saved readable on purpose.', accounts: Object.values(accounts) }, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(tmp, file);
  };
  const norm = e => String(e || '').trim().toLowerCase();
  const personByEmail = e => people.find(p => p.email === norm(e)) || null;
  const personByKey = k => people.find(p => p.key === k) || null;
  return {
    people, personByEmail, personByKey,
    other: key => people.find(p => p.key !== key) || null,
    get: email => accounts[norm(email)] || null,
    create(email, password) {
      const p = personByEmail(email); if (!p) throw Object.assign(new Error('This email is not allowed.'), { code: 403 });
      accounts[p.email] = { email: p.email, key: p.key, name: p.name, password, verified: false, createdAt: Date.now() }; save(); return accounts[p.email];
    },
    verify(email) { const a = accounts[norm(email)]; if (a) { a.verified = true; save(); } },
    setPassword(email, password) { const a = accounts[norm(email)]; if (a) { a.password = password; save(); } }
  };
}
module.exports = { createAccounts, loadPeople };

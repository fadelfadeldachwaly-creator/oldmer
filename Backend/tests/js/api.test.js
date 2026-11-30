'use strict';
// Run with:  npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const { createApp } = require('../../server.js');

let app, base, port, mails = [], tmp;

function setup(extra = {}) {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'olw-'));
  const D = path.join(tmp, 'Database');
  const mk = (...p) => fs.mkdirSync(path.join(D, ...p), { recursive: true });
  mk('assets/images/photos'); mk('assets/videos'); mk('songs/Amr Diab'); mk('songs/Random'); mk('songs/Ramy Sabry'); mk('data');
  const REAL = path.join(__dirname, '../../..');
  fs.cpSync(path.join(REAL, 'Frontend/cache-data'), path.join(tmp, 'Frontend/cache-data'), { recursive: true });
  fs.cpSync(path.join(REAL, 'Database/assets/icons'), path.join(D, 'assets/icons'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'Frontend/styles'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'Frontend/index.html'), '<html>shell</html>');
  fs.writeFileSync(path.join(tmp, 'Frontend/styles/main.css'), 'body{}');
  fs.writeFileSync(path.join(D, 'data/content.json'), JSON.stringify({ gate: { enabled: true, passwords: ['jolita'], title: 'T', prompt: 'P', hint: 'H' }, secretText: 'private words' }));
  fs.writeFileSync(path.join(D, 'assets/images/photo-1.jpg'), 'JPEGDATA0123456789');
  fs.writeFileSync(path.join(D, 'assets/images/fawzeya-1.webp'), 'x');
  fs.writeFileSync(path.join(D, 'assets/images/photos/new.png'), 'x');
  fs.writeFileSync(path.join(D, 'songs/Amr Diab/02 - Second.mp3'), '0123456789');
  fs.writeFileSync(path.join(D, 'songs/Amr Diab/01_First_Song.mp3'), 'abcdefghij');
  fs.writeFileSync(path.join(D, 'songs/Random/x.mp3'), 'x');
  fs.writeFileSync(path.join(tmp, 'secret.txt'), 'nope');
  mails = [];
  fs.writeFileSync(path.join(D, 'data/people.json'), JSON.stringify([{ key: 'fadel', name: 'Fadel', email: 'fadel.dachwaly@icloud.com' }, { key: 'jolene', name: 'Jolene', email: 'jolene@example.com' }]));
  app = createApp({ root: tmp, dataDir: path.join(tmp, 'Database/data'), log: (...a) => { if (process.env.DBG) console.error(...a); }, ...extra });
  return new Promise(r => app.server.listen(0, '127.0.0.1', () => { port = app.server.address().port; base = `http://127.0.0.1:${port}`; r(); }));
}
const teardown = async () => { await app.close(); fs.rmSync(tmp, { recursive: true, force: true }); };
async function call(method, url, body, cookie, headers = {}) {
  const r = await fetch(base + url, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  let j = null; try { j = await r.clone().json(); } catch (e) { /* not json */ }
  return { status: r.status, json: j, headers: r.headers, res: r };
}
const cookieOf = r => (r.headers.getSetCookie() || []).map(c => c.split(';')[0]).join('; ');
test('health, locked content, gate', async () => {
  await setup();
  assert.equal((await call('GET', '/api/health')).json.ok, true);
  assert.equal((await call('GET', '/api/content')).status, 401);
  assert.equal((await call('GET', '/media/photo-1.jpg')).status, 401);
  const html = await (await fetch(base + '/')).text();
  assert.ok(!html.includes('private words') && !html.includes('jolita'), 'config must not leak in the page');
  assert.equal((await call('POST', '/api/gate', { password: 'nope' })).status, 401);
  const g = await call('POST', '/api/gate', { password: '  JOLITA ' }); assert.equal(g.status, 200);
  const ck = cookieOf(g);
  const c = await call('GET', '/api/content', null, ck); assert.equal(c.json.secretText, 'private words'); assert.equal(c.json.gate.passwords, undefined);
  assert.equal((await call('GET', '/media/photo-1.jpg', null, ck)).status, 200);
  assert.equal((await call('GET', '/api/status', null, ck)).json.access, true);
  const forged = await call('GET', '/media/photo-1.jpg', null, 'olw_gate=' + (Date.now() + 1e9) + '.forged'); assert.equal(forged.status, 401);
  await teardown();
});

test('static: ranges, traversal, no source leaks', async () => {
  await setup();
  const ck = cookieOf(await call('POST', '/api/gate', { password: 'jolita' }));
  const r = await fetch(base + '/media/photo-1.jpg', { headers: { Cookie: ck, Range: 'bytes=2-5' } });
  assert.equal(r.status, 206); assert.equal(await r.text(), 'EGDA'); assert.equal(r.headers.get('content-range'), 'bytes 2-5/18');
  assert.equal((await fetch(base + '/media/photo-1.jpg', { headers: { Cookie: ck, Range: 'bytes=999-' } })).status, 416);
  for (const p of ['/media/../secret.txt', '/media/%2e%2e/secret.txt', '/media/..%2fsecret.txt', '/server.js', '/Database/data/content.json', '/Database/data/secret.key', '/Backend/server.js', '/.env', '/secret.txt', '/media/.hidden'])
    assert.ok([404, 401].includes((await fetch(base + p, { headers: { Cookie: ck } })).status), p);
  await teardown();
});

test('songs and media listing', async () => {
  await setup();
  assert.equal((await call('GET', '/api/songs')).status, 401);
  const ck = cookieOf(await call('POST', '/api/gate', { password: 'jolita' }));
  const s = (await call('GET', '/api/songs', null, ck)).json.groups;
  assert.deepEqual(s.map(g => g.name), ['Amr Diab', 'Ramy Sabry', 'Random']);
  assert.deepEqual(s[0].tracks.map(t => t.title), ['First Song', 'Second']);
  assert.equal((await call('GET', s[0].tracks[0].url, null, ck)).status, 200);
  assert.equal(s[1].tracks.length, 0);
  const m = (await call('GET', '/api/media', null, ck)).json.files; assert.deepEqual(m, ['photo-1.jpg', 'photos/new.png']);
  await teardown();
});



const F = 'fadel.dachwaly@icloud.com', J = 'jolene@example.com';
async function signUp(gate, email, pw = 'secret123') {
  const r = await call('POST', '/api/auth/signup', { email, password: pw }, gate);
  assert.equal(r.status, 200); return cookieOf(r);
}

test('login: only the two emails, no email check, readable accounts.json', async () => {
  await setup();
  const gate = cookieOf(await call('POST', '/api/gate', { password: 'jolita' }));
  assert.equal((await call('POST', '/api/auth/check', { email: F }, undefined)).status, 401);                  // gate first
  assert.equal((await call('POST', '/api/auth/check', { email: 'stranger@example.com' }, gate)).status, 403);
  assert.equal((await call('POST', '/api/auth/signup', { email: 'stranger@example.com', password: 'secret123' }, gate)).status, 403);
  assert.deepEqual((await call('POST', '/api/auth/check', { email: F.toUpperCase() }, gate)).json, { name: 'Fadel', step: 'signup' });
  assert.equal((await call('POST', '/api/auth/signup', { email: F, password: 'abc' }, gate)).status, 400);     // too short
  const ck = await signUp(gate, F);
  const st = (await call('GET', '/api/status', null, ck)).json; assert.equal(st.user.name, 'Fadel'); assert.equal(st.user.patternSet, false);
  const acc = JSON.parse(fs.readFileSync(path.join(tmp, 'Database/passwords/accounts.json'), 'utf8')).accounts;
  assert.equal(acc.length, 1); assert.equal(acc[0].password, 'secret123'); assert.equal(acc[0].verified, true);
  assert.equal((await call('POST', '/api/auth/signup', { email: F, password: 'another1' }, gate)).status, 409);
  assert.equal((await call('POST', '/api/auth/login', { email: F, password: 'nope' }, gate)).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: F, password: 'secret123' }, gate)).status, 200);
  assert.equal((await call('POST', '/api/auth/check', { email: F }, gate)).json.step, 'login');
  await teardown();
});

test('notes: each person only gets the notes written TO them', async () => {
  await setup();
  const gate = cookieOf(await call('POST', '/api/gate', { password: 'jolita' }));
  assert.equal((await call('GET', '/api/notes', null, gate)).status, 401);                            // password only, not logged in
  const fk = await signUp(gate, F), jk = await signUp(gate, J);
  assert.equal((await call('POST', '/api/notes', { body: 'Hi Jolene, I love you' }, fk)).json.to, 'Jolene');
  assert.equal((await call('POST', '/api/notes', { body: 'Hi Fadel, me too' }, jk)).json.to, 'Fadel');
  const fa = (await call('GET', '/api/notes', null, fk)).json, ja = (await call('GET', '/api/notes', null, jk)).json;
  assert.equal(fa.me.name, 'Fadel'); assert.deepEqual(fa.notes.map(n => [n.from, n.body]), [['Jolene', 'Hi Fadel, me too']]);   // not his own note
  assert.deepEqual(ja.notes.map(n => [n.from, n.body]), [['Fadel', 'Hi Jolene, I love you']]);
  assert.equal((await call('POST', '/api/notes', { body: '   ' }, fk)).status, 400);
  await call('POST', '/api/notes/read', { id: fa.notes[0].id }, fk);
  assert.equal((await call('GET', '/api/notes', null, fk)).json.notes[0].read, true);
  assert.equal((await call('GET', '/api/notes', null, jk)).json.notes[0].read, false);
  await teardown();
});

test('pattern: per person, saves json + png, identifies who opens it, 5 wrong tries lock 30s', async () => {
  await setup();
  assert.equal((await call('GET', '/api/status')).json.patternSet, false);
  const gate = cookieOf(await call('POST', '/api/gate', { password: 'jolita' }));
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1, 2, 5] }, gate)).status, 401);   // log in first
  const fk = await signUp(gate, F), jk = await signUp(gate, J);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1] }, fk)).status, 400);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1, 1, 2] }, fk)).status, 400);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1, 2, 5] }, fk)).status, 200);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1, 2, 5] }, jk)).status, 409);       // no two people share one
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [6, 7, 8, 5] }, jk)).status, 200);
  const dir = path.join(tmp, 'Database/passwords');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'pattern-fadel.json'), 'utf8')).pattern, [0, 1, 2, 5]);
  assert.deepEqual([...fs.readFileSync(path.join(dir, 'pattern-jolene.png')).subarray(1, 4)], [80, 78, 71]);
  const r1 = await call('POST', '/api/pattern', { pattern: [0, 1, 2, 5] }); assert.equal(r1.json.name, 'Fadel');
  assert.equal((await call('GET', '/api/notes', null, cookieOf(r1))).json.me.name, 'Fadel');                // the pattern IS the identity
  const r2 = await call('POST', '/api/pattern', { pattern: [6, 7, 8, 5] }); assert.equal(r2.json.name, 'Jolene');
  for (let i = 0; i < 4; i++) assert.equal((await call('POST', '/api/pattern', { pattern: [8, 7, 6, 3] })).status, 401);
  const locked = await call('POST', '/api/pattern', { pattern: [8, 7, 6, 3] }); assert.equal(locked.status, 429); assert.ok(locked.json.retryAfter > 0);
  assert.equal((await call('POST', '/api/pattern', { pattern: [0, 1, 2, 5] })).status, 429);
  await teardown();
});

test('pattern: changing needs the current pattern; offline files are served; private folders are not', async () => {
  await setup();
  const gate = cookieOf(await call('POST', '/api/gate', { password: 'jolita' }));
  const fk = await signUp(gate, F);
  await call('POST', '/api/pattern/set', { pattern: [0, 1, 2, 5] }, fk);
  const ck = cookieOf(await call('POST', '/api/pattern', { pattern: [0, 1, 2, 5] }));
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [3, 4, 5, 8] }, ck)).status, 401);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [3, 4, 5, 8], current: [0, 1, 2, 5] }, ck)).status, 200);
  assert.equal((await call('POST', '/api/pattern', { pattern: [3, 4, 5, 8] })).status, 200);
  const sw = await fetch(base + '/sw.js'); await sw.text(); assert.equal(sw.status, 200); assert.equal(sw.headers.get('service-worker-allowed'), '/');
  const mf = await fetch(base + '/manifest.webmanifest'); await mf.text(); assert.equal(mf.headers.get('content-type'), 'application/manifest+json');
  const icn = await fetch(base + '/icons/icon-192.png'); await icn.arrayBuffer(); assert.equal(icn.status, 200);
  const shell = (await call('GET', '/api/shell')).json.files; assert.ok(shell.includes('/index.html') && !shell.includes('/cache-data/sw.js'));
  for (const u of ['/Database/passwords/accounts.json', '/Database/passwords/pattern-fadel.json', '/Database/data/notes.json', '/Database/data/people.json']) { const r = await fetch(base + u); await r.text(); assert.equal(r.status, 404, u); }
  await teardown();
});

test('date ideas: matches only appear when both have picked; gallery uploads + captions', async () => {
  await setup();
  const gate = cookieOf(await call('POST', '/api/gate', { password: 'jolita' }));
  const login = async email => { await call('POST', '/api/auth/signup', { email, password: 'secret12' }, gate); return gate + '; ' + cookieOf(await call('POST', '/api/auth/login', { email, password: 'secret12' }, gate)); };
  const fk = await login('fadel.dachwaly@icloud.com'), jk = await login('jolene@example.com');
  assert.equal((await call('GET', '/api/ideas', null, gate)).status, 401);
  await call('POST', '/api/ideas', { where: ['Cinema', 'Mall'], when: ['Thursday'], what: ['Eat'], food: [], note: 'x' }, fk);
  let f = (await call('GET', '/api/ideas', null, fk)).json; assert.equal(f.otherSubmitted, false); assert.equal(f.matches, undefined);
  let j = (await call('GET', '/api/ideas', null, jk)).json; assert.equal(j.matches, undefined); assert.equal(j.otherSubmitted, true); assert.equal(j.mine, null);
  await call('POST', '/api/ideas', { where: ['cinema', 'Cafe'], when: ['Tonight'], what: ['Eat'] }, jk);
  f = (await call('GET', '/api/ideas', null, fk)).json; assert.deepEqual(f.matches.where, ['Cinema']); assert.deepEqual(f.matches.what, ['Eat']); assert.deepEqual(f.matches.when, []);
  // upload
  const up = await fetch(base + '/api/gallery/upload', { method: 'POST', headers: { 'Content-Type': 'image/png', Cookie: fk }, body: Buffer.from('PNGDATA') });
  assert.equal(up.status, 200); const item = (await up.json()).item; assert.equal(item.by, 'Fadel');
  assert.equal((await fetch(base + '/api/gallery/upload', { method: 'POST', headers: { 'Content-Type': 'text/html', Cookie: fk }, body: 'x' })).status, 415);
  const g1 = await fetch(base + '/api/gallery/upload', { method: 'POST', headers: { 'Content-Type': 'image/png', Cookie: gate }, body: 'x' });
  assert.equal(g1.status, 200); await call('POST', '/api/gallery/delete', { id: (await g1.json()).item.id }, gate);
  assert.equal((await fetch(base + '/api/gallery/upload', { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: 'x' })).status, 401);
  assert.equal((await call('GET', '/media/' + item.src, null, fk)).status, 200);
  assert.equal((await call('POST', '/api/gallery/caption', { src: item.src, caption: 'Our day' }, jk)).status, 200);
  assert.equal((await call('POST', '/api/gallery/caption', { src: 'photo-1.jpg', caption: 'New words' }, jk)).status, 200);
  assert.equal((await call('POST', '/api/gallery/caption', { src: '../../x', caption: 'no' }, jk)).status, 400);
  const g = (await call('GET', '/api/gallery', null, fk)).json; assert.equal(g.items[0].caption, 'Our day'); assert.equal(g.captions['photo-1.jpg'], 'New words');
  assert.equal((await call('POST', '/api/gallery/delete', { id: item.id }, fk)).status, 200);
  assert.equal((await call('GET', '/media/' + item.src, null, fk)).status, 404);
  // letters: each writes for the other; only the writer edits
  let lf = (await call('GET', '/api/letters', null, fk)).json; assert.ok(Array.isArray(lf.mine)); assert.equal(lf.inbox.length, 0);
  const mk = (await call('POST', '/api/letters', { title: 'Open when you miss me', body: 'Hello' }, fk)).json.letter;
  let lj = (await call('GET', '/api/letters', null, jk)).json; assert.ok(lj.inbox.some(x => x.id === mk.id));
  assert.equal((await call('POST', '/api/letters', { id: mk.id, title: 'x', body: 'hack' }, jk)).status, 400);
  assert.equal((await call('POST', '/api/letters/open', { id: mk.id }, jk)).status, 200);
  assert.equal((await call('POST', '/api/letters/open', { id: mk.id }, fk)).status, 404);
  assert.equal((await call('POST', '/api/letters/delete', { id: mk.id }, jk)).status, 404);
  assert.equal((await call('POST', '/api/letters/delete', { id: mk.id }, fk)).status, 200);
  await teardown();
});

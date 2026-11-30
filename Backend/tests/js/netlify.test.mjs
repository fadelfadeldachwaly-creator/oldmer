// Run with:  npm run test:netlify   (needs `npm run build` once, so netlify/functions/lib/data.mjs exists)
import test from 'node:test';
import assert from 'node:assert';
import { createHandler } from '../../../netlify/functions/lib/app.mjs';

/* a tiny in-memory stand-in for Netlify Blobs */
function memoryBlobs() {
  const stores = {};
  return name => {
    const m = (stores[name] ||= new Map());
    return {
      async get(k, o = {}) { if (!m.has(k)) return null; const v = m.get(k); return o.type === 'json' ? JSON.parse(v) : o.type === 'arrayBuffer' ? v : typeof v === 'string' ? v : Buffer.from(v).toString(); },
      async setJSON(k, v) { m.set(k, JSON.stringify(v)); },
      async set(k, v) { m.set(k, v); },
      async delete(k) { m.delete(k); }
    };
  };
}
const people = [{ key: 'fadel', name: 'Fadel', email: 'fadel@example.com' }, { key: 'jolene', name: 'Jolene', email: 'jolene@example.com' }];
const content = { gate: { enabled: true, passwords: ['jolita'], title: 'T', prompt: 'P', hint: 'H' }, secretText: 'private words', letters: [{ title: 'Open when…', blurb: 'b', body: 'hello' }] };
const setup = () => {
  const h = createHandler(memoryBlobs(), { people, content, songs: [{ id: 'Random', name: 'Random', tracks: [] }], media: ['photo-1.jpg'], shell: ['/index.html'], env: {} });
  const call = async (method, path, body, ck, headers = {}) => {
    const isBuf = body instanceof Uint8Array;
    const r = await h(new Request('https://olw.test' + path, { method, headers: { ...(body && !isBuf ? { 'Content-Type': 'application/json' } : {}), ...(ck ? { Cookie: ck } : {}), ...headers }, body: body ? (isBuf ? body : JSON.stringify(body)) : undefined }), { ip: '1.2.3.4' });
    let j = null; try { j = await r.clone().json(); } catch (e) { /* not json */ }
    return { status: r.status, json: j, res: r, cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
  };
  return call;
};
const login = async (call, email, pw = 'secret1') => {
  const gate = (await call('POST', '/api/gate', { password: ' JOLITA ' })).cookie;
  let r = await call('POST', '/api/auth/signup', { email, password: pw }, gate);
  if (r.status === 409) r = await call('POST', '/api/auth/login', { email, password: pw }, gate);
  assert.equal(r.status, 200); return r.cookie;
};

test('gate, locked content, no password leak', async () => {
  const call = setup();
  assert.equal((await call('GET', '/api/health')).json.ok, true);
  assert.equal((await call('GET', '/api/content')).status, 401);
  assert.equal((await call('POST', '/api/gate', { password: 'nope' })).status, 401);
  const g = await call('POST', '/api/gate', { password: ' JOLITA ' }); assert.equal(g.status, 200);
  assert.match(g.res.headers.get('set-cookie'), /Secure/);
  const c = await call('GET', '/api/content', null, g.cookie); assert.equal(c.json.secretText, 'private words'); assert.equal(c.json.gate.passwords, undefined);
  assert.equal((await call('GET', '/api/songs', null, g.cookie)).status, 200);
  assert.equal((await call('GET', '/api/media', null, g.cookie)).json.files[0], 'photo-1.jpg');
  assert.equal((await call('GET', '/api/content', null, 'olw_gate=' + (Date.now() + 1e9) + '.p.-.forged')).status, 401);
  assert.equal((await call('POST', '/api/gate', { password: 'jolita' }, null, { Origin: 'https://evil.test' })).status, 403);
});

test('accounts: only the two emails, signup then login, persists', async () => {
  const call = setup();
  const gate = (await call('POST', '/api/gate', { password: 'jolita' })).cookie;
  assert.equal((await call('POST', '/api/auth/check', { email: 'x@y.com' }, gate)).status, 403);
  assert.equal((await call('POST', '/api/auth/check', { email: 'JOLENE@example.com' }, gate)).json.step, 'signup');
  assert.equal((await call('POST', '/api/auth/signup', { email: 'jolene@example.com', password: '123' }, gate)).status, 400);
  assert.equal((await call('POST', '/api/auth/signup', { email: 'jolene@example.com', password: 'secret1' }, gate)).status, 200);
  assert.equal((await call('POST', '/api/auth/check', { email: 'jolene@example.com' }, gate)).json.step, 'login');
  assert.equal((await call('POST', '/api/auth/signup', { email: 'jolene@example.com', password: 'other11' }, gate)).status, 409);
  assert.equal((await call('POST', '/api/auth/login', { email: 'jolene@example.com', password: 'wrong' }, gate)).status, 401);
  const ok = await call('POST', '/api/auth/login', { email: 'jolene@example.com', password: 'secret1' }, gate);
  assert.equal(ok.status, 200);
  assert.equal((await call('GET', '/api/status', null, ok.cookie)).json.user.name, 'Jolene');
});

test('pattern: set, unlock tells who, lock after 5 wrong', async () => {
  const call = setup();
  const f = await login(call, 'fadel@example.com'), j = await login(call, 'jolene@example.com');
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1] }, f)).status, 400);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1, 2, 5] }, f)).status, 200);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [0, 1, 2, 5] }, j)).status, 409);
  assert.equal((await call('POST', '/api/pattern/set', { pattern: [6, 7, 8, 5] }, j)).status, 200);
  const u = await call('POST', '/api/pattern', { pattern: [6, 7, 8, 5] }); assert.equal(u.json.name, 'Jolene');
  assert.equal((await call('GET', '/api/status', null, u.cookie)).json.user.key, 'jolene');
  for (let i = 0; i < 4; i++) assert.equal((await call('POST', '/api/pattern', { pattern: [1, 2, 3, 4] })).status, 401);
  assert.equal((await call('POST', '/api/pattern', { pattern: [1, 2, 3, 4] })).status, 429);
  assert.equal((await call('POST', '/api/pattern', { pattern: [6, 7, 8, 5] })).status, 429);   // still locked, even with the right one
});

test('notes: only the ones written TO you', async () => {
  const call = setup();
  const f = await login(call, 'fadel@example.com'), j = await login(call, 'jolene@example.com');
  assert.equal((await call('POST', '/api/notes', { body: ' ' }, f)).status, 400);
  assert.equal((await call('POST', '/api/notes', { body: 'Miss you ♡' }, f)).json.to, 'Jolene');
  assert.equal((await call('GET', '/api/notes', null, f)).json.notes.length, 0);
  const inbox = (await call('GET', '/api/notes', null, j)).json.notes; assert.equal(inbox.length, 1); assert.equal(inbox[0].from, 'Fadel'); assert.equal(inbox[0].read, false);
  await call('POST', '/api/notes/read', { id: inbox[0].id }, j);
  assert.equal((await call('GET', '/api/notes', null, j)).json.notes[0].read, true);
  assert.equal((await call('GET', '/api/notes')).status, 401);
});

test('date ideas: both pick, matches show', async () => {
  const call = setup();
  const f = await login(call, 'fadel@example.com'), j = await login(call, 'jolene@example.com');
  await call('POST', '/api/ideas', { where: ['Mall', 'Cinema'], food: ['Pizza'] }, f);
  assert.equal((await call('GET', '/api/ideas', null, j)).json.matches, undefined);
  const r = await call('POST', '/api/ideas', { where: ['cinema', 'Park'], food: ['Sushi'] }, j);
  assert.deepEqual(r.json.matches.where, ['cinema']); assert.deepEqual(r.json.matches.food, []);
  await call('POST', '/api/ideas', { clear: true }, j);
  assert.equal((await call('GET', '/api/ideas', null, j)).json.mine, null);
});

test('letters: starter envelopes, write, open, edit rules', async () => {
  const call = setup();
  const f = await login(call, 'fadel@example.com'), j = await login(call, 'jolene@example.com');
  const jl = (await call('GET', '/api/letters', null, j)).json; assert.equal(jl.inbox.length, 1); assert.equal(jl.mine.length, 0);
  const id = jl.inbox[0].id;
  assert.equal((await call('POST', '/api/letters/open', { id }, j)).status, 200);
  assert.ok((await call('GET', '/api/letters', null, j)).json.inbox[0].openedAt > 0);
  assert.equal((await call('POST', '/api/letters', { id, title: 'hack', body: 'x' }, j)).status, 400);   // she did not write it
  assert.equal((await call('POST', '/api/letters', { title: '' }, j)).status, 400);
  const made = await call('POST', '/api/letters', { title: 'For you', body: 'hi' }, j); assert.equal(made.json.letter.to, 'fadel');
  assert.equal((await call('GET', '/api/letters', null, f)).json.inbox.length, 1);
  assert.equal((await call('POST', '/api/letters/delete', { id: made.json.letter.id }, j)).status, 200);
});

test('gallery: upload, serve behind the gate, caption, delete, size/type limits', async () => {
  const call = setup();
  const j = await login(call, 'jolene@example.com');
  const bytes = new Uint8Array([1, 2, 3, 4, 5]);
  assert.equal((await call('POST', '/api/gallery/upload', bytes, j, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await call('POST', '/api/gallery/upload', new Uint8Array(5 * 1024 * 1024), j, { 'Content-Type': 'image/jpeg' })).status, 413);
  const up = await call('POST', '/api/gallery/upload', bytes, j, { 'Content-Type': 'image/png' });
  assert.equal(up.status, 200); assert.equal(up.json.item.by, 'Jolene'); assert.match(up.json.item.src, /^uploads\/.+\.png$/);
  const got = await call('GET', '/media/' + up.json.item.src, null, j); assert.equal(got.status, 200); assert.equal(got.res.headers.get('content-type'), 'image/png');
  assert.deepEqual([...new Uint8Array(await got.res.arrayBuffer())], [1, 2, 3, 4, 5]);
  assert.equal((await call('GET', '/media/' + up.json.item.src)).status, 401);
  assert.equal((await call('POST', '/api/gallery/caption', { src: up.json.item.src, caption: 'Our day', date: '2026-11-28' }, j)).status, 200);
  assert.equal((await call('POST', '/api/gallery/caption', { src: 'photo-1.jpg', caption: 'Old one' }, j)).status, 200);   // a photo that ships with the site
  assert.equal((await call('POST', '/api/gallery/caption', { src: '../etc/passwd', caption: 'x' }, j)).status, 400);
  const list = (await call('GET', '/api/gallery', null, j)).json;
  assert.equal(list.items[0].caption, 'Our day'); assert.equal(list.items[0].date, '2026-11-28'); assert.equal(list.captions['photo-1.jpg'], 'Old one'); assert.equal(list.maxMB, 4);
  assert.equal((await call('POST', '/api/gallery/delete', { id: up.json.item.id }, j)).status, 200);
  assert.equal((await call('GET', '/media/' + up.json.item.src, null, j)).status, 404);
});

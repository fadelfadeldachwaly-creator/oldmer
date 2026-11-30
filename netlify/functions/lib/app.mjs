/* Our Little World: the API as one function. Same routes and answers as Backend/server.js.
   createHandler(openStore) -> async (Request, context) => Response
   openStore(name) must return a Netlify-Blobs-like store (get / setJSON / set / delete). */
import crypto from 'node:crypto';
import { content as CONTENT, people as PEOPLE_RAW, songs as SONGS, media as MEDIA, shell as SHELL } from './data.mjs';

const DAY = 864e5;
const MAX_UPLOAD = 4 * 1024 * 1024;          // a Netlify Function accepts about 6 MB per request
const GROUPS = ['vibe', 'where', 'when', 'what', 'food', 'extras'];
const UPLOAD_TYPES = { 'image/jpeg': ['.jpg', 'image'], 'image/png': ['.png', 'image'], 'image/webp': ['.webp', 'image'], 'image/gif': ['.gif', 'image'], 'image/avif': ['.avif', 'image'],
  'video/mp4': ['.mp4', 'video'], 'video/quicktime': ['.mov', 'video'], 'video/webm': ['.webm', 'video'] };
const MIME_BY_EXT = Object.fromEntries(Object.entries(UPLOAD_TYPES).map(([m, [e]]) => [e.slice(1), m]));
const cut = (s, n) => String(s || '').trim().slice(0, n);
const norm = e => String(e || '').trim().toLowerCase();
const safeEqual = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const ymdCairo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/* ---- unlock patterns: 3x3 dots numbered 0..8 ---- */
const validPattern = p => Array.isArray(p) && p.length >= 4 && p.length <= 9 && p.every(n => Number.isInteger(n) && n >= 0 && n <= 8) && new Set(p).size === p.length;
const samePattern = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((n, i) => n === b[i]);

function cleanIdeas(b) {
  const out = { note: cut(b.note, 300) };
  for (const g of GROUPS) {
    const seen = new Set();
    out[g] = (Array.isArray(b[g]) ? b[g] : []).map(x => String(x).trim().slice(0, 40)).filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 14);
  }
  return out;
}
function ideasView(picks, me, other) {
  const mine = picks[me] || null, theirs = other ? picks[other] || null : null;
  const out = { mine, otherSubmitted: !!theirs };
  if (theirs) out.theirs = theirs;
  if (mine && theirs) {
    out.matches = {};
    for (const g of GROUPS) { const t = new Set((theirs[g] || []).map(x => x.toLowerCase())); out.matches[g] = (mine[g] || []).filter(x => t.has(x.toLowerCase())); }
  }
  return out;
}

export function createHandler(openStore, opts = {}) {
  const env = opts.env || process.env;
  const content = opts.content || CONTENT;
  const songs = opts.songs || SONGS, media = opts.media || MEDIA, shell = opts.shell || SHELL;
  const people = (opts.people || PEOPLE_RAW).map(p => {
    const o = p.key === 'fadel' ? env.FADEL_EMAIL : p.key === 'jolene' ? env.JOLENE_EMAIL : '';
    return { ...p, email: norm(o || p.email) };
  });
  const personByEmail = e => people.find(p => p.email === norm(e)) || null;
  const personByKey = k => people.find(p => p.key === k) || null;
  const otherOf = k => people.find(p => p.key !== k) || null;
  const gatePasswords = () => env.GATE_PASSWORDS ? env.GATE_PASSWORDS.split(',').map(s => s.trim()).filter(Boolean) : (content.gate || {}).passwords || [];
  const gateEnabled = () => (content.gate || {}).enabled !== false;

  let data, files;            // opened per request (cheap)
  const load = async (key, fallback) => (await data.get(key, { type: 'json' })) ?? fallback;
  const save = (key, value) => data.setJSON(key, value);

  /* ---------- small helpers ---------- */
  const json = (code, obj, headers) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(headers || {}) } });
  const fail = (code, message) => Object.assign(new Error(message), { code });
  const ipOf = (req, ctx) => (ctx && ctx.ip) || req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || '?';
  const isSecure = req => new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  const parseCookies = req => { const o = {}; for (const part of String(req.headers.get('cookie') || '').split(';')) { const i = part.indexOf('='); if (i > 0) { try { o[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { /* skip */ } } } return o; };
  const cookie = (req, name, value, maxAgeSec) => `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isSecure(req) ? '; Secure' : ''}`;
  async function readJson(req) {
    if (!/^application\/json/i.test(req.headers.get('content-type') || '')) throw fail(415, 'JSON only');
    const text = await req.text();
    if (text.length > 20000) throw fail(413, 'Too large');
    try { return JSON.parse(text || '{}'); } catch (e) { throw fail(400, 'Bad JSON'); }
  }
  function sameOrigin(req) {
    const o = req.headers.get('origin'); if (!o) return true;
    try { return new URL(o).host === (req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host); } catch (e) { return false; }
  }

  /* too many tries (saved in Blobs, so it holds even when the function wakes up fresh) */
  async function limited(key, max, windowMs, ip) {
    const k = key + ':' + ip, t = Date.now();
    const rate = await load('rate', {});
    for (const kk of Object.keys(rate)) { rate[kk] = rate[kk].filter(x => t - x < windowMs); if (!rate[kk].length) delete rate[kk]; }
    const arr = rate[k] || [];
    if (arr.length >= max) { await save('rate', rate); return true; }
    arr.push(t); rate[k] = arr; await save('rate', rate); return false;
  }
  const tooManyTries = () => json(429, { error: 'Too many tries. Please wait a bit and try again.' });

  /* ---------- the gate (a signed cookie) ---------- */
  let secretCache = null;
  async function secret() {
    if (env.SESSION_SECRET) return env.SESSION_SECRET;
    if (secretCache) return secretCache;
    let s = await data.get('secret', { type: 'text' });
    if (!s) { s = crypto.randomBytes(32).toString('hex'); await data.set('secret', s); }
    return (secretCache = s);
  }
  const sign = async (exp, via, who) => crypto.createHmac('sha256', await secret()).update(`gate.${via}.${who}.${exp}`).digest('base64url');
  async function gateCookieValue(via, who) { const exp = Date.now() + 30 * DAY; return `${exp}.${via}.${who || '-'}.${await sign(exp, via, who || '-')}`; }
  async function gateInfo(req) {
    const v = parseCookies(req).olw_gate; if (!v) return null;
    const [exp, via, who, sig] = v.split('.'); if (!exp || !sig || !['p', 'n'].includes(via) || +exp < Date.now()) return null;
    if (!safeEqual(sig, await sign(exp, via, who))) return null;
    return { via, user: who === '-' ? null : personByKey(who) };
  }
  const setGate = async (req, via, who) => ({ 'Set-Cookie': cookie(req, 'olw_gate', await gateCookieValue(via, who), 30 * 86400) });

  /* ---------- the routes ---------- */
  async function route(req, ctx) {
    const url = new URL(req.url), p = url.pathname, method = req.method;
    const ip = ipOf(req, ctx);
    const g = await gateInfo(req);
    const hasAccess = !gateEnabled() || !!g;
    const me = g && g.user;
    const needLogin = () => json(401, { error: 'Please log in first.' });
    const locked = () => json(401, { error: 'Locked' });

    /* photos and videos added from the site (kept in Blobs; only after the gate) */
    const up = /^\/media\/uploads\/([\w.-]+)$/.exec(p);
    if (up) {
      if (!hasAccess) return new Response(null, { status: 401, headers: { 'Cache-Control': 'no-store' } });
      const buf = await files.get(up[1], { type: 'arrayBuffer' });
      if (!buf) return new Response('Not found', { status: 404 });
      const ext = up[1].split('.').pop().toLowerCase();
      return new Response(buf, { status: 200, headers: { 'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
    }

    if (p === '/api/health') return json(200, { ok: true });
    if (method === 'POST' && !sameOrigin(req)) return json(403, { error: 'Forbidden' });

    const patterns = await load('patterns', {});
    const anyPattern = () => Object.keys(patterns).length > 0;
    const patternOwner = pat => people.map(x => x.key).find(k => patterns[k] && samePattern(patterns[k], pat)) || null;

    if (p === '/api/status' && method === 'GET') {
      const gt = content.gate;
      return json(200, { access: hasAccess, via: g && g.via, user: me ? { key: me.key, name: me.name, email: me.email, patternSet: !!patterns[me.key] } : null, patternSet: anyPattern(), gate: gt ? { title: gt.title, prompt: gt.prompt, hint: gt.hint } : {} });
    }
    if (p === '/api/gate' && method === 'POST') {
      if (await limited('gate', 10, 15 * 60e3, ip)) return tooManyTries();
      const b = await readJson(req), given = String(b.password || '').trim().toLowerCase();
      if (!(given && gatePasswords().some(x => safeEqual(String(x).trim().toLowerCase(), given)))) return json(401, { error: 'Not quite. Try again ♡' });
      return json(200, { ok: true }, await setGate(req, 'p', null));
    }

    /* wrong pattern tries: 5 wrong, then wait 30 seconds (saved in Blobs) */
    const lockKey = 'lock:' + ip;
    const lockLeft = async () => { const t = (await load('locks', {}))[lockKey]; return t && t.until > Date.now() ? Math.ceil((t.until - Date.now()) / 1000) : 0; };
    const patternFail = async () => {
      const locks = await load('locks', {}), t = locks[lockKey] || { n: 0, until: 0 }; t.n++;
      if (t.n >= 5) { t.n = 0; t.until = Date.now() + 30000; }
      locks[lockKey] = t; for (const k of Object.keys(locks)) if (locks[k].until < Date.now() - 3600e3 && !locks[k].n) delete locks[k];
      await save('locks', locks); return t;
    };
    const patternOk = async () => { const locks = await load('locks', {}); if (locks[lockKey]) { delete locks[lockKey]; await save('locks', locks); } };
    const tooMany = secs => json(429, { error: `Too many wrong tries. Try again in ${secs} seconds.`, retryAfter: secs }, { 'Retry-After': String(secs) });

    if (p === '/api/pattern' && method === 'POST') {
      if (!anyPattern()) return json(400, { error: 'No pattern has been created yet.' });
      const wait = await lockLeft(); if (wait) return tooMany(wait);
      const b = await readJson(req), who = patternOwner(b.pattern);
      if (!who) {
        const t = await patternFail();
        return t.until > Date.now() ? tooMany(Math.ceil((t.until - Date.now()) / 1000)) : json(401, { error: 'Not the right pattern. Try again ♡', left: 5 - t.n });
      }
      await patternOk();
      return json(200, { ok: true, name: personByKey(who).name }, await setGate(req, 'n', who));
    }
    if (p === '/api/pattern/set' && method === 'POST') {
      if (!hasAccess) return locked();
      if (!me) return needLogin();
      const b = await readJson(req);
      if (patterns[me.key] && g.via !== 'p') {
        const wait = await lockLeft(); if (wait) return tooMany(wait);
        if (!samePattern(b.current, patterns[me.key])) {
          const t = await patternFail();
          return t.until > Date.now() ? tooMany(Math.ceil((t.until - Date.now()) / 1000)) : json(401, { error: 'The current pattern is not right.', left: 5 - t.n });
        }
        await patternOk();
      }
      if (!validPattern(b.pattern)) return json(400, { error: 'A pattern needs at least 4 different dots.' });
      if (people.some(o => o.key !== me.key && patterns[o.key] && samePattern(patterns[o.key], b.pattern))) return json(409, { error: 'Please choose a different pattern.' });
      patterns[me.key] = b.pattern.slice(); await save('patterns', patterns);
      return json(200, { ok: true });
    }

    /* ----- email accounts: only the two allowed emails ----- */
    if (p.startsWith('/api/auth/') && method === 'POST') {
      if (!hasAccess) return locked();
      if (await limited('auth', 30, 15 * 60e3, ip)) return tooManyTries();
      const b = await readJson(req), email = norm(b.email), person = personByEmail(email);
      const NOPE = () => json(403, { error: 'Only the two of us can log in here. This email is not on the list.' });
      const accounts = await load('accounts', {});
      const acc = accounts[email] || null;
      if (p === '/api/auth/check') {
        if (!person) return NOPE();
        return json(200, { name: person.name, step: acc && acc.verified ? 'login' : 'signup' });
      }
      if (!person) return NOPE();
      if (p === '/api/auth/signup') {
        if (acc && acc.verified) return json(409, { error: 'This email already has an account. Log in instead.' });
        const pw = String(b.password || ''); if (pw.length < 6) return json(400, { error: 'Choose a password with at least 6 characters.' });
        accounts[person.email] = { email: person.email, key: person.key, name: person.name, password: pw, verified: true, createdAt: Date.now() };
        await save('accounts', accounts);
        return json(200, { ok: true, name: person.name }, await setGate(req, (g && g.via) || 'p', person.key));
      }
      if (p === '/api/auth/login') {
        if (!acc || !acc.verified) return json(401, { error: 'No account yet for this email. Create one first.' });
        if (!safeEqual(String(b.password || ''), acc.password)) return json(401, { error: 'Wrong password.' });
        return json(200, { ok: true, name: person.name }, await setGate(req, (g && g.via) || 'p', person.key));
      }
      return json(404, { error: 'Not found' });
    }

    /* ----- love notes: you only ever get the notes written TO you ----- */
    if (p === '/api/notes' || p === '/api/notes/read') {
      if (!hasAccess) return locked();
      if (!me) return needLogin();
      const other = otherOf(me.key);
      const store = await load('notes', { notes: [] }), notes = store.notes;
      if (p === '/api/notes/read' && method === 'POST') {
        const b = await readJson(req), n = notes.find(x => x.id === +b.id && x.to === me.key);
        if (n && !n.read) { n.read = true; await save('notes', store); }
        return json(200, { ok: true });
      }
      if (method === 'GET') return json(200, { me: { key: me.key, name: me.name }, other: other ? { key: other.key, name: other.name } : null, notes: notes.filter(n => n.to === me.key).sort((a, b) => b.at - a.at).map(n => ({ id: n.id, from: personByKey(n.from).name, body: n.body, at: n.at, read: n.read })) });
      if (method === 'POST') {
        if (await limited('notes', 30, 60 * 60e3, ip)) return tooManyTries();
        const b = await readJson(req), body = String(b.body || '').trim();
        if (!body) return json(400, { error: 'Write something first ♡' });
        if (!other) return json(400, { error: 'There is nobody to send it to yet.' });
        notes.push({ id: notes.reduce((m, x) => Math.max(m, x.id), 0) + 1, from: me.key, to: other.key, body: body.slice(0, 2000), at: Date.now(), read: false });
        await save('notes', store);
        return json(200, { ok: true, to: other.name });
      }
      return json(405, { error: 'Not allowed' });
    }

    /* ----- date ideas ----- */
    if (p === '/api/ideas') {
      if (!hasAccess) return locked();
      if (!me) return needLogin();
      const other = otherOf(me.key), picks = (await load('ideas', { picks: {} })).picks;
      const who = { me: { key: me.key, name: me.name }, other: other ? { key: other.key, name: other.name } : null };
      if (method === 'GET') return json(200, { ...who, ...ideasView(picks, me.key, other && other.key) });
      if (method === 'POST') {
        if (await limited('ideas', 60, 60 * 60e3, ip)) return tooManyTries();
        const b = await readJson(req);
        if (b.clear) delete picks[me.key]; else picks[me.key] = { ...cleanIdeas(b), at: Date.now() };
        await save('ideas', { picks });
        return json(200, { ok: true, ...ideasView(picks, me.key, other && other.key) });
      }
      return json(405, { error: 'Not allowed' });
    }

    /* ----- Open When envelopes ----- */
    if (p === '/api/letters' || p.startsWith('/api/letters/')) {
      if (!hasAccess) return locked();
      if (!me) return needLogin();
      const other = otherOf(me.key);
      let doc = await load('letters', null);
      if (!doc || !Array.isArray(doc.letters)) {      // first time: Fadel's starter envelopes
        doc = { letters: (content.letters || []).map((l, i) => ({ id: 'start-' + (i + 1), from: 'fadel', to: 'jolene', title: cut(l.title, 120), blurb: cut(l.blurb, 160), body: cut(l.body, 8000), at: Date.now() + i, openedAt: 0 })) };
        await save('letters', doc);
      }
      const list = doc.letters;
      if (p === '/api/letters' && method === 'GET') return json(200, { me: { key: me.key, name: me.name }, other: other ? { key: other.key, name: other.name } : null, inbox: list.filter(l => l.to === me.key), mine: list.filter(l => l.from === me.key) });
      if (method !== 'POST') return json(405, { error: 'Not allowed' });
      if (await limited('letters', 200, 60 * 60e3, ip)) return tooManyTries();
      const b = await readJson(req);
      if (p === '/api/letters') {
        const title = cut(b.title, 120); if (!title) return json(400, { error: 'Give the envelope a title.' });
        if (b.id) {
          const l = list.find(x => x.id === String(b.id)); if (!l || l.from !== me.key) return json(400, { error: 'You can only edit envelopes you wrote.' });
          Object.assign(l, { title, blurb: cut(b.blurb, 160), body: cut(b.body, 8000), updatedAt: Date.now() });
          if (l.openedAt && b.body !== undefined) l.openedAt = 0;
          await save('letters', doc); return json(200, { ok: true, letter: l });
        }
        if (list.filter(x => x.from === me.key).length >= 100) return json(400, { error: 'That is a lot of envelopes already ♡' });
        const l = { id: crypto.randomBytes(5).toString('hex'), from: me.key, to: other && other.key, title, blurb: cut(b.blurb, 160), body: cut(b.body, 8000), at: Date.now(), openedAt: 0 };
        list.push(l); await save('letters', doc); return json(200, { ok: true, letter: l });
      }
      if (p === '/api/letters/delete') { const i = list.findIndex(x => x.id === String(b.id) && x.from === me.key); if (i < 0) return json(404, { error: 'Not found.' }); list.splice(i, 1); await save('letters', doc); return json(200, { ok: true }); }
      if (p === '/api/letters/open') { const l = list.find(x => x.id === String(b.id) && x.to === me.key); if (!l) return json(404, { error: 'Not found.' }); if (!l.openedAt) { l.openedAt = Date.now(); await save('letters', doc); } return json(200, { ok: true }); }
      return json(404, { error: 'Not found' });
    }

    /* ----- photos and videos added from the site, and their captions ----- */
    if (p === '/api/gallery' && method === 'GET') {
      if (!hasAccess) return locked();
      const db = await load('gallery', { items: [], captions: {}, dates: {} });
      return json(200, { items: db.items, captions: db.captions || {}, dates: db.dates || {}, maxMB: Math.floor(MAX_UPLOAD / 1048576) });
    }
    if (p.startsWith('/api/gallery/') && method === 'POST') {
      if (!hasAccess) return locked();
      const who = me || { name: '' };
      const db = await load('gallery', { items: [], captions: {}, dates: {} });
      db.captions = db.captions || {}; db.dates = db.dates || {};
      if (p === '/api/gallery/upload') {
        if (await limited('upload', 80, 60 * 60e3, ip)) return tooManyTries();
        const mime = String(req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase(), t = UPLOAD_TYPES[mime];
        if (!t) return json(415, { error: 'Only photos (jpg, png, webp, gif) and videos (mp4, mov, webm) can be added.' });
        const len = +req.headers.get('content-length') || 0;
        if (len > MAX_UPLOAD) return json(413, { error: `That file is too big (${MAX_UPLOAD / 1048576} MB max here).` });
        const buf = await req.arrayBuffer();
        if (!buf.byteLength) return json(400, { error: 'Empty file.' });
        if (buf.byteLength > MAX_UPLOAD) return json(413, { error: `That file is too big (${MAX_UPLOAD / 1048576} MB max here).` });
        const name = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}${t[0]}`;
        await files.set(name, buf);
        const item = { id: name.replace(/\.[^.]+$/, ''), src: 'uploads/' + name, type: t[1], caption: '', by: who.name, date: ymdCairo(), at: Date.now() };
        db.items.push(item); await save('gallery', db);
        return json(200, { ok: true, item });
      }
      const b = await readJson(req);
      if (p === '/api/gallery/caption') {
        const src = String(b.src || ''), caption = cut(b.caption, 300), dateOk = b.date !== undefined && (b.date === '' || /^\d{4}-\d{2}-\d{2}$/.test(b.date));
        const it = db.items.find(x => x.src === src);
        if (it) { it.caption = caption; if (dateOk) it.date = b.date; }
        else if (/^[\w ./()-]{1,160}$/.test(src) && !src.includes('..')) { db.captions[src] = caption; if (dateOk) db.dates[src] = b.date; }
        else return json(400, { error: 'Unknown photo.' });
        await save('gallery', db); return json(200, { ok: true });
      }
      if (p === '/api/gallery/delete') {
        const i = db.items.findIndex(x => x.id === String(b.id || '')); if (i < 0) return json(404, { error: 'Not found.' });
        const [it] = db.items.splice(i, 1); await save('gallery', db);
        try { await files.delete(it.src.replace(/^uploads\//, '')); } catch (e) { /* already gone */ }
        return json(200, { ok: true });
      }
      return json(404, { error: 'Not found' });
    }

    if (p === '/api/shell' && method === 'GET') return json(200, { files: shell });
    if (p === '/api/lock' && method === 'POST') return json(200, { ok: true }, { 'Set-Cookie': cookie(req, 'olw_gate', '', 0) });
    if (!['/api/content', '/api/songs', '/api/media'].includes(p)) return json(404, { error: 'Not found' });
    if (method !== 'GET') return json(405, { error: 'Not allowed' });
    if (!hasAccess) return locked();
    if (p === '/api/songs') return json(200, { groups: songs });
    if (p === '/api/media') return json(200, { files: media });
    const cfg = JSON.parse(JSON.stringify(content)); if (cfg.gate) delete cfg.gate.passwords;   // passwords never leave the server
    return json(200, cfg);
  }

  return async function handle(req, ctx) {
    try {
      try { data = openStore('olw'); files = openStore('olw-uploads'); }
      catch (e) { console.error('getStore failed:', e.message); return json(500, { error: 'DB init failed: ' + e.message }); }
      return await route(req, ctx);
    } catch (e) {
      if (!e.code || e.code >= 500) console.error('error', req.method, req.url, e && e.stack || e);
      const code = e.code && e.code < 600 ? e.code : 500;
      return json(code, { error: e.code && e.code < 500 ? e.message : 'Something went wrong.' + (e.message && /blobs|siteID|token/i.test(e.message) ? ' (storage: ' + e.message + ')' : '') });
    }
  };
}

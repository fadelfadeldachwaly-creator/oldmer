'use strict';
/* ==========================================================================
   OUR LITTLE WORLD - server (port 3013)
   Zero dependencies. Needs Node.js 22.5+.
   Run:  node Backend/server.js      (see README.md and .env.example)
   Does: password gate, serves the Frontend, the texts (content.json),
         the photos and the songs library (only after the gate password).
   ========================================================================== */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { loadDotEnv } = require('./config/js/env');
const { now, DAY, safeEqual } = require('./utils/js/helpers');
const { scanSongs, scanMedia } = require('./services/library');
const { resolveSafe, serveFile } = require('./services/static-files');
const patternStore = require('./services/pattern');
const { createAccounts, loadPeople } = require('./services/accounts');
const { createNotes } = require('./services/notes');
const { createIdeas } = require('./services/ideas');
const { createGallery } = require('./services/gallery');
const { createLetters } = require('./services/letters');

/* every html/css/js file of the Frontend (the offline worker saves these) */
function listShell(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) out.push(...listShell(dir, r));
    else if (/\.(html|css|js|webmanifest)$/.test(e.name) && r !== 'cache-data/sw.js') out.push('/' + r);
  }
  return out;
}

function createApp(opts = {}) {
  /* the project root holds Frontend/, Backend/, Database/ and shared/ */
  const root = opts.root || path.join(__dirname, '..');
  const env = opts.env || process.env;
  const frontendDir = path.join(root, 'Frontend');
  const imagesDir = path.join(root, 'Database', 'assets', 'images');
  const videosDir = path.join(root, 'Database', 'assets', 'videos');
  const songsDir = path.join(root, 'Database', 'songs');
  const iconsDir = path.join(root, 'Database', 'assets', 'icons');
  const cacheDataDir = path.join(frontendDir, 'cache-data');
  const contentFile = path.join(root, 'Database', 'data', 'content.json');
  const dataDir = opts.dataDir || env.DATA_DIR || path.join(root, 'Database', 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const isProd = env.NODE_ENV === 'production';
  const trustProxy = env.TRUST_PROXY === '1';
  const log = opts.log || ((...a) => console.log(new Date().toISOString(), ...a));

  const passDir = opts.passwordsDir || path.join(root, 'Database', 'passwords');
  const people = opts.people || loadPeople(path.join(root, 'Database', 'data', 'people.json'), env);
  const accounts = createAccounts(passDir, people);
  const patterns = patternStore.createStore(passDir, people.map(x => x.key));
  const notes = createNotes(dataDir);
  const ideas = createIdeas(dataDir);
  const uploadsDir = opts.uploadsDir || path.join(imagesDir, 'uploads');
  const maxUploadBytes = (+env.UPLOAD_MAX_MB > 0 ? +env.UPLOAD_MAX_MB : 150) * 1024 * 1024;
  const gallery = createGallery(dataDir, uploadsDir, maxUploadBytes);
  /* secret for signing the gate cookie (kept in Database/data/secret.key) */
  let secret = opts.secret || env.SESSION_SECRET;
  if (!secret) {
    const f = path.join(dataDir, 'secret.key');
    try { secret = fs.readFileSync(f, 'utf8').trim(); } catch (e) { secret = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(f, secret, { mode: 0o600 }); }
  }

  /* texts are read at request time, so edits apply without a restart */
  let idx = { mtime: 0, cfg: null };
  function loadContent() {
    try {
      const st = fs.statSync(contentFile);
      if (st.mtimeMs !== idx.mtime) idx = { mtime: st.mtimeMs, cfg: JSON.parse(fs.readFileSync(contentFile, 'utf8')) };
    } catch (e) { log('content.json problem:', e.message); }
    return idx.cfg || {};
  }
  const letters = createLetters(dataDir, loadContent().letters || []);
  const gatePasswords = () => opts.gatePasswords || (env.GATE_PASSWORDS ? env.GATE_PASSWORDS.split(',').map(s => s.trim()).filter(Boolean) : (loadContent().gate || {}).passwords || []);
  const gateEnabled = () => (loadContent().gate || {}).enabled !== false;

  /* ---------- request helpers ---------- */
  const ipOf = req => (trustProxy && req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress) || '?';
  const isSecure = req => !!req.socket.encrypted || env.COOKIE_SECURE === '1' || (trustProxy && req.headers['x-forwarded-proto'] === 'https');
  function parseCookies(req) {
    const o = {};
    for (const part of String(req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0) o[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
    return o;
  }
  const cookie = (req, name, value, maxAgeSec) => `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isSecure(req) ? '; Secure' : ''}`;
  const hits = new Map();
  function limited(req, res, key, max, windowMs) {
    const k = key + ':' + ipOf(req), t = now();
    const arr = (hits.get(k) || []).filter(x => t - x < windowMs);
    if (arr.length >= max) { hits.set(k, arr); json(res, 429, { error: 'Too many tries. Please wait a bit and try again.' }); return true; }
    arr.push(t); hits.set(k, arr); return false;
  }
  const sweep = setInterval(() => { const t = now(); for (const [k, a] of hits) if (!a.some(x => t - x < 3600e3)) hits.delete(k); }, 600e3); sweep.unref();

  function securityHeaders(res, req, html) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (isSecure(req)) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    if (html) res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  }
  function json(res, code, obj, headers) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(headers || {}) });
    res.end(JSON.stringify(obj));
  }
  function readJson(req) {
    return new Promise((resolve, reject) => {
      if (!/^application\/json/i.test(req.headers['content-type'] || '')) return reject(Object.assign(new Error('JSON only'), { code: 415 }));
      let n = 0; const chunks = [];
      req.on('data', c => { n += c.length; if (n > 20000) { reject(Object.assign(new Error('Too large'), { code: 413 })); req.destroy(); } else chunks.push(c); });
      req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(Object.assign(new Error('Bad JSON'), { code: 400 })); } });
      req.on('error', reject);
    });
  }
  function sameOrigin(req) {
    const o = req.headers.origin; if (!o) return true;
    try { return new URL(o).host === req.headers.host; } catch (e) { return false; }
  }

  /* ---------- the gate ---------- */
  /* The gate cookie says: when it ends, HOW they got in (p = password, n = pattern) and WHO they are (a person's key, or "-") */
  const sign = (exp, via, who) => crypto.createHmac('sha256', secret).update(`gate.${via}.${who}.${exp}`).digest('base64url');
  const gateCookieValue = (via, who) => { const exp = now() + 30 * DAY; return `${exp}.${via}.${who || '-'}.${sign(exp, via, who || '-')}`; };
  function gateInfo(req) {
    const v = parseCookies(req).olw_gate; if (!v) return null;
    const [exp, via, who, sig] = v.split('.'); if (!exp || !sig || !['p', 'n'].includes(via) || +exp < now()) return null;
    if (!safeEqual(sig, sign(exp, via, who))) return null;
    return { via, user: who === '-' ? null : accounts.personByKey(who) };
  }
  const gateVia = req => { const g = gateInfo(req); return g && g.via; };
  const meOf = req => { const g = gateInfo(req); return g && g.user; };
  const hasAccess = req => !gateEnabled() || !!gateInfo(req);
  const setGate = (req, via, who) => ({ 'Set-Cookie': cookie(req, 'olw_gate', gateCookieValue(via, who), 30 * 86400) });

  /* wrong pattern tries: 5 wrong, then wait 30 seconds */
  const tries = new Map();
  function patternLock(req) { const t = tries.get(ipOf(req)); return t && t.until > now() ? Math.ceil((t.until - now()) / 1000) : 0; }
  function patternFail(req) {
    const k = ipOf(req), t = tries.get(k) || { n: 0, until: 0 }; t.n++;
    if (t.n >= 5) { t.n = 0; t.until = now() + 30000; }
    tries.set(k, t); return t;
  }
  const patternOk = req => tries.delete(ipOf(req));
  function tooMany(res, secs) { return json(res, 429, { error: `Too many wrong tries. Try again in ${secs} seconds.`, retryAfter: secs }, { 'Retry-After': String(secs) }); }

  /* ---------- HTTP routes ---------- */
  async function api(req, res, url) {
    const p = url.pathname, method = req.method;
    if (p === '/api/health') return json(res, 200, { ok: true });
    if (method === 'POST' && !sameOrigin(req)) return json(res, 403, { error: 'Forbidden' });
    if (p === '/api/status' && method === 'GET') {
      const g = loadContent().gate;
      const me = meOf(req);
      return json(res, 200, { access: hasAccess(req), via: gateVia(req), user: me ? { key: me.key, name: me.name, email: me.email, patternSet: patterns.isSet(me.key) } : null, patternSet: patterns.anySet(), gate: g ? { title: g.title, prompt: g.prompt, hint: g.hint } : {} });
    }
    if (p === '/api/gate' && method === 'POST') {
      if (limited(req, res, 'gate', 10, 15 * 60e3)) return;
      const b = await readJson(req); const given = String(b.password || '').trim().toLowerCase();
      const ok = given && gatePasswords().some(x => safeEqual(String(x).trim().toLowerCase(), given));
      if (!ok) return json(res, 401, { error: 'Not quite. Try again ♡' });
      return json(res, 200, { ok: true }, setGate(req, 'p', null));
    }
    if (p === '/api/pattern' && method === 'POST') {   // unlock with a pattern (this also tells who is opening it)
      if (!patterns.anySet()) return json(res, 400, { error: 'No pattern has been created yet.' });
      const wait = patternLock(req); if (wait) return tooMany(res, wait);
      const b = await readJson(req), who = patterns.owner(b.pattern);
      if (!who) {
        const t = patternFail(req);
        return t.until > now() ? tooMany(res, Math.ceil((t.until - now()) / 1000)) : json(res, 401, { error: 'Not the right pattern. Try again ♡', left: 5 - t.n });
      }
      patternOk(req);
      return json(res, 200, { ok: true, name: accounts.personByKey(who).name }, setGate(req, 'n', who));
    }
    if (p === '/api/pattern/set' && method === 'POST') {   // create or change MY pattern
      if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
      const me = meOf(req); if (!me) return json(res, 401, { error: 'Please log in first.' });
      const b = await readJson(req);
      if (patterns.isSet(me.key) && gateVia(req) !== 'p') {      // changing it needs the old pattern (or the password route)
        const wait = patternLock(req); if (wait) return tooMany(res, wait);
        if (!patternStore.same(b.current, patterns.get(me.key))) {
          const t = patternFail(req);
          return t.until > now() ? tooMany(res, Math.ceil((t.until - now()) / 1000)) : json(res, 401, { error: 'The current pattern is not right.', left: 5 - t.n });
        }
        patternOk(req);
      }
      patterns.set(me.key, b.pattern);
      return json(res, 200, { ok: true });
    }

    /* ----- email accounts: only the two allowed emails ----- */
    if (p.startsWith('/api/auth/') && method === 'POST') {
      if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
      if (limited(req, res, 'auth', 30, 15 * 60e3)) return;
      const b = await readJson(req), email = String(b.email || '').trim().toLowerCase(), person = accounts.personByEmail(email);
      const NOPE = () => json(res, 403, { error: 'Only the two of us can log in here. This email is not on the list.' });
      if (p === '/api/auth/check') {                               // which step comes next for this email?
        if (!person) return NOPE();
        const acc = accounts.get(email);
        return json(res, 200, { name: person.name, step: acc && acc.verified ? 'login' : 'signup' });
      }
      if (!person) return NOPE();
      if (p === '/api/auth/signup') {                              // first time: choose a password, no email check
        const acc = accounts.get(email);
        if (acc && acc.verified) return json(res, 409, { error: 'This email already has an account. Log in instead.' });
        const pw = String(b.password || ''); if (pw.length < 6) return json(res, 400, { error: 'Choose a password with at least 6 characters.' });
        accounts.create(email, pw); accounts.verify(email);
        return json(res, 200, { ok: true, name: person.name }, setGate(req, gateVia(req) || 'p', person.key));
      }
      if (p === '/api/auth/login') {
        const acc = accounts.get(email);
        if (!acc || !acc.verified) return json(res, 401, { error: 'No account yet for this email. Create one first.' });
        if (!safeEqual(String(b.password || ''), acc.password)) return json(res, 401, { error: 'Wrong password.' });
        return json(res, 200, { ok: true, name: person.name }, setGate(req, gateVia(req) || 'p', person.key));
      }
      return json(res, 404, { error: 'Not found' });
    }

    /* ----- love notes: you only ever get the notes written TO you ----- */
    if (p === '/api/notes') {
      if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
      const me = meOf(req); if (!me) return json(res, 401, { error: 'Please log in first.' });
      const other = accounts.other(me.key);
      if (method === 'GET') return json(res, 200, { me: { key: me.key, name: me.name }, other: other ? { key: other.key, name: other.name } : null, notes: notes.inbox(me.key).map(n => ({ id: n.id, from: accounts.personByKey(n.from).name, body: n.body, at: n.at, read: n.read })) });
      if (method === 'POST') {
        if (limited(req, res, 'notes', 30, 60 * 60e3)) return;
        const b = await readJson(req), body = String(b.body || '').trim();
        if (!body) return json(res, 400, { error: 'Write something first ♡' });
        if (!other) return json(res, 400, { error: 'There is nobody to send it to yet.' });
        notes.add(me.key, other.key, body);
        return json(res, 200, { ok: true, to: other.name });
      }
      return json(res, 405, { error: 'Not allowed' });
    }
    if (p === '/api/notes/read' && method === 'POST') {
      const me = meOf(req); if (!me) return json(res, 401, { error: 'Please log in first.' });
      const b = await readJson(req); notes.markRead(me.key, +b.id); return json(res, 200, { ok: true });
    }
    /* ----- date ideas: both pick privately, matches appear when both have picked ----- */
    if (p === '/api/ideas') {
      if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
      const me = meOf(req); if (!me) return json(res, 401, { error: 'Please log in first.' });
      const other = accounts.other(me.key);
      if (method === 'GET') return json(res, 200, { me: { key: me.key, name: me.name }, other: other ? { key: other.key, name: other.name } : null, ...ideas.view(me.key, other && other.key) });
      if (method === 'POST') {
        if (limited(req, res, 'ideas', 60, 60 * 60e3)) return;
        const b = await readJson(req);
        if (b.clear) ideas.clear(me.key); else ideas.set(me.key, b);
        return json(res, 200, { ok: true, ...ideas.view(me.key, other && other.key) });
      }
      return json(res, 405, { error: 'Not allowed' });
    }
    /* ----- Open When envelopes: each of you writes them for the other ----- */
    if (p === '/api/letters' || p.startsWith('/api/letters/')) {
      if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
      const me = meOf(req); if (!me) return json(res, 401, { error: 'Please log in first.' });
      const other = accounts.other(me.key);
      if (p === '/api/letters' && method === 'GET') return json(res, 200, { me: { key: me.key, name: me.name }, other: other ? { key: other.key, name: other.name } : null, ...letters.forPerson(me.key) });
      if (method !== 'POST') return json(res, 405, { error: 'Not allowed' });
      if (limited(req, res, 'letters', 200, 60 * 60e3)) return;
      const b = await readJson(req);
      if (p === '/api/letters') { const r = letters.upsert(me.key, other && other.key, b); return r.error ? json(res, 400, { error: r.error }) : json(res, 200, { ok: true, letter: r.letter }); }
      if (p === '/api/letters/delete') return letters.remove(me.key, b.id) ? json(res, 200, { ok: true }) : json(res, 404, { error: 'Not found.' });
      if (p === '/api/letters/open') return letters.open(me.key, b.id) ? json(res, 200, { ok: true }) : json(res, 404, { error: 'Not found.' });
      return json(res, 404, { error: 'Not found' });
    }
    /* ----- photos and videos added from the site, and their captions ----- */
    if (p === '/api/gallery' && method === 'GET') {
      if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
      return json(res, 200, { ...gallery.list(), maxMB: Math.floor(maxUploadBytes / 1048576) });
    }
    if (p.startsWith('/api/gallery/') && method === 'POST') {
      if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
      const me = meOf(req) || { name: '' };   // anyone past the gate may add photos; the name is only a label
      if (p === '/api/gallery/upload') {
        if (limited(req, res, 'upload', 80, 60 * 60e3)) return;
        const item = await gallery.receive(req, me.name, ymdCairo());
        return json(res, 200, { ok: true, item });
      }
      const b = await readJson(req);
      if (p === '/api/gallery/caption') return gallery.setCaption(b.src, b.caption, b.date) ? json(res, 200, { ok: true }) : json(res, 400, { error: 'Unknown photo.' });
      if (p === '/api/gallery/delete') return gallery.remove(String(b.id || '')) ? json(res, 200, { ok: true }) : json(res, 404, { error: 'Not found.' });
      return json(res, 404, { error: 'Not found' });
    }
    if (p === '/api/shell' && method === 'GET') return json(res, 200, { files: opts.shell || listShell(frontendDir) });
    if (p === '/api/lock' && method === 'POST') return json(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, 'olw_gate', '', 0) });
    if (!['/api/content', '/api/songs', '/api/media'].includes(p)) return json(res, 404, { error: 'Not found' });
    if (method !== 'GET') return json(res, 405, { error: 'Not allowed' });
    if (!hasAccess(req)) return json(res, 401, { error: 'Locked' });
    if (p === '/api/songs') return json(res, 200, { groups: opts.library ? opts.library.songs : scanSongs(songsDir) });
    if (p === '/api/media') return json(res, 200, { files: opts.library ? opts.library.media : scanMedia(imagesDir) });
    const cfg = JSON.parse(JSON.stringify(loadContent())); if (cfg.gate) delete cfg.gate.passwords;   // passwords never leave the server
    return json(res, 200, cfg);
  }

  const ymdCairo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x'); const p = url.pathname;
      securityHeaders(res, req, p === '/' || p.endsWith('.html'));
      if (p.startsWith('/api/')) return await api(req, res, url);
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
      if (p === '/sw.js') {   // the offline worker lives in Frontend/cache-data but must be served from the site root
        const f = resolveSafe(cacheDataDir, 'sw.js'); if (!f) { res.writeHead(404); return res.end(); }
        res.setHeader('Service-Worker-Allowed', '/'); return serveFile(req, res, f, 'no-cache');
      }
      if (p === '/manifest.webmanifest') {
        const f = resolveSafe(cacheDataDir, 'manifest.webmanifest'); if (!f) { res.writeHead(404); return res.end(); }
        res.setHeader('Content-Type', 'application/manifest+json'); return serveFile(req, res, f, 'no-cache');
      }
      const ic = /^\/icons\/([\w.-]+\.png)$/.exec(p);
      if (ic) { const f = resolveSafe(iconsDir, ic[1]); if (!f) { res.writeHead(404); return res.end(); } return serveFile(req, res, f, 'public, max-age=86400'); }
      const m = /^\/(media|songs)\/(.+)$/.exec(p);
      if (m) {   // photos and songs: only after the gate password
        if (!hasAccess(req)) { res.writeHead(401, { 'Cache-Control': 'no-store' }); return res.end(); }
        const f = m[1] === 'songs' ? resolveSafe(songsDir, m[2]) : (m[2].startsWith('uploads/') ? resolveSafe(uploadsDir, m[2].slice(8)) : (resolveSafe(imagesDir, m[2]) || resolveSafe(videosDir, m[2])));
        if (!f) { res.writeHead(404); return res.end(); }
        return serveFile(req, res, f, 'private, max-age=3600');
      }
      /* the Frontend folder: pages, styles, scripts, components (no secrets in there) */
      const f = resolveSafe(frontendDir, p === '/' ? 'index.html' : p.slice(1));
      if (f && /\.(html|css|js)$/.test(f)) return serveFile(req, res, f, 'no-cache');
      if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
      res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found');
    } catch (e) {
      if (!res.headersSent) json(res, e.code && e.code < 600 ? e.code : 500, { error: e.code && e.code < 500 ? e.message : 'Something went wrong.' });
      else res.destroy();
      if (!e.code || e.code >= 500) log('error', req.method, req.url, e.stack || e);
    }
  });
  return { server, isProd, close: () => new Promise(r => { clearInterval(sweep); server.close(() => r()); server.closeAllConnections?.(); }) };
}

module.exports = { createApp, listShell };

if (require.main === module) {
  loadDotEnv(path.join(__dirname, '..', '.env'));
  const port = +process.env.PORT || 3013;
  const app = createApp();
  app.server.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`Our Little World is running on http://localhost:${port}`));
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => app.close().then(() => process.exit(0)));
}

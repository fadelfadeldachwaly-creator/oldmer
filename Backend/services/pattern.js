'use strict';
/* Unlock patterns: 3x3 dots numbered 0..8 (left to right, top to bottom). Each person has their own.
   Saved in Database/passwords/pattern-<name>.json (readable) and pattern-<name>.png (a picture of the shape).
   Unlocking with a pattern also tells the site WHO is opening it. */
const fs = require('node:fs');
const path = require('node:path');
const { Canvas } = require('./png');

const valid = p => Array.isArray(p) && p.length >= 4 && p.length <= 9 && p.every(n => Number.isInteger(n) && n >= 0 && n <= 8) && new Set(p).size === p.length;
const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((n, i) => n === b[i]);

function patternPng(p, size = 360) {
  const c = new Canvas(size);
  c.rect([251, 244, 236]);
  const pos = i => [0.22 + (i % 3) * 0.28, 0.22 + Math.floor(i / 3) * 0.28];
  const accent = [142, 34, 52];
  for (let i = 0; i < 9; i++) { const [x, y] = pos(i); c.ring(x, y, 0.06, 0.012, [190, 170, 160]); c.circle(x, y, 0.016, [190, 170, 160]); }
  for (let k = 1; k < p.length; k++) { const [ax, ay] = pos(p[k - 1]), [bx, by] = pos(p[k]); c.line(ax, ay, bx, by, 0.018, accent, 0.85); }
  p.forEach((d, k) => { const [x, y] = pos(d); c.circle(x, y, 0.062, accent, 0.2); c.circle(x, y, 0.03, accent); if (k === 0) c.ring(x, y, 0.075, 0.01, accent); });
  return c.toPng();
}

function createStore(dir, keys) {
  fs.mkdirSync(dir, { recursive: true });
  const cur = {};
  for (const k of keys) { try { const j = JSON.parse(fs.readFileSync(path.join(dir, `pattern-${k}.json`), 'utf8')); if (valid(j.pattern)) cur[k] = j.pattern; } catch (e) { /* none yet */ } }
  return {
    get: k => cur[k] || null,
    isSet: k => !!cur[k],
    anySet: () => Object.keys(cur).length > 0,
    /* whose pattern is this? (null if nobody's) */
    owner: p => keys.find(k => cur[k] && same(cur[k], p)) || null,
    set(k, p) {
      if (!valid(p)) throw Object.assign(new Error('A pattern needs at least 4 different dots.'), { code: 400 });
      const other = keys.find(o => o !== k && cur[o] && same(cur[o], p));
      if (other) throw Object.assign(new Error('Please choose a different pattern.'), { code: 409 });
      cur[k] = p.slice();
      const jsonFile = path.join(dir, `pattern-${k}.json`), tmp = jsonFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ note: 'Dots are numbered 0-8, left to right, top to bottom. The .png shows the shape.', owner: k, pattern: cur[k], dots: cur[k].map(n => n + 1).join('-'), updatedAt: new Date().toISOString() }, null, 2) + '\n', { mode: 0o600 });
      fs.renameSync(tmp, jsonFile);
      fs.writeFileSync(path.join(dir, `pattern-${k}.png`), patternPng(cur[k]));
    }
  };
}
module.exports = { createStore, valid, same, patternPng };

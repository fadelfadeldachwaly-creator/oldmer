'use strict';
/* "Open When" envelopes: each person writes envelopes for the other. Only the writer can edit or delete them;
   only the person they are for sees them. Saved in Database/data/letters.json (first run: Fadel's ten starter envelopes). */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cut = (s, n) => String(s || '').trim().slice(0, n);

function createLetters(dir, seed) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'letters.json');
  let list = null;
  try { list = JSON.parse(fs.readFileSync(file, 'utf8')).letters; } catch (e) { /* first run */ }
  const save = () => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ letters: list }, null, 2) + '\n'); fs.renameSync(tmp, file); };
  if (!Array.isArray(list)) {
    list = (seed || []).map((l, i) => ({ id: 'start-' + (i + 1), from: 'fadel', to: 'jolene', title: cut(l.title, 120), blurb: cut(l.blurb, 160), body: cut(l.body, 8000), at: Date.now() + i, openedAt: 0 }));
    save();
  }
  return {
    forPerson: key => ({ inbox: list.filter(l => l.to === key), mine: list.filter(l => l.from === key) }),
    upsert(me, other, b) {
      const title = cut(b.title, 120); if (!title) return { error: 'Give the envelope a title.' };
      if (b.id) {
        const l = list.find(x => x.id === String(b.id)); if (!l || l.from !== me) return { error: 'You can only edit envelopes you wrote.' };
        Object.assign(l, { title, blurb: cut(b.blurb, 160), body: cut(b.body, 8000), updatedAt: Date.now() });
        if (l.openedAt && b.body !== undefined) l.openedAt = 0;   // changed after she opened it: it is new again
        save(); return { letter: l };
      }
      if (list.filter(x => x.from === me).length >= 100) return { error: 'That is a lot of envelopes already ♡' };
      const l = { id: crypto.randomBytes(5).toString('hex'), from: me, to: other, title, blurb: cut(b.blurb, 160), body: cut(b.body, 8000), at: Date.now(), openedAt: 0 };
      list.push(l); save(); return { letter: l };
    },
    remove(me, id) { const i = list.findIndex(x => x.id === String(id) && x.from === me); if (i < 0) return false; list.splice(i, 1); save(); return true; },
    open(me, id) { const l = list.find(x => x.id === String(id) && x.to === me); if (!l) return false; if (!l.openedAt) { l.openedAt = Date.now(); save(); } return true; }
  };
}
module.exports = { createLetters };

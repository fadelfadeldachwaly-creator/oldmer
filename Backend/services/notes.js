'use strict';
/* Love notes: each one is written by one person TO the other. Saved in Database/data/notes.json. */
const fs = require('node:fs');
const path = require('node:path');

function createNotes(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'notes.json');
  let notes = [];
  try { notes = JSON.parse(fs.readFileSync(file, 'utf8')).notes || []; } catch (e) { /* first run */ }
  const save = () => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ notes }, null, 2) + '\n'); fs.renameSync(tmp, file); };
  return {
    /* only the notes written TO this person, newest first */
    inbox: key => notes.filter(n => n.to === key).sort((a, b) => b.at - a.at),
    add(from, to, body) {
      const n = { id: (notes.reduce((m, x) => Math.max(m, x.id), 0)) + 1, from, to, body: String(body).trim().slice(0, 2000), at: Date.now(), read: false };
      notes.push(n); save(); return n;
    },
    markRead(key, id) { const n = notes.find(x => x.id === id && x.to === key); if (n && !n.read) { n.read = true; save(); } }
  };
}
module.exports = { createNotes };

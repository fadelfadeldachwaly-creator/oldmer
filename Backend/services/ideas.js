'use strict';
/* Date ideas: each person picks privately; matches show only once BOTH have picked. Saved in Database/data/ideas.json */
const fs = require('node:fs');
const path = require('node:path');
const GROUPS = ['vibe', 'where', 'when', 'what', 'food', 'extras'];

function clean(b) {
  const out = { note: String(b.note || '').trim().slice(0, 300) };
  for (const g of GROUPS) {
    const seen = new Set();
    out[g] = (Array.isArray(b[g]) ? b[g] : []).map(x => String(x).trim().slice(0, 40)).filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 14);
  }
  return out;
}
function createIdeas(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'ideas.json');
  let picks = {};
  try { picks = JSON.parse(fs.readFileSync(file, 'utf8')).picks || {}; } catch (e) { /* first run */ }
  const save = () => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ picks }, null, 2) + '\n'); fs.renameSync(tmp, file); };
  return {
    set(key, body) { picks[key] = { ...clean(body), at: Date.now() }; save(); },
    clear(key) { delete picks[key]; save(); },
    /* what this person may see: their own picks always; the other's picks and the matches only when both have picked */
    view(me, other) {
      const mine = picks[me] || null, theirs = other ? picks[other] || null : null;
      const out = { mine, otherSubmitted: !!theirs };
      if (theirs) out.theirs = theirs;   // either of you may look at the other's picks
      if (mine && theirs) {
        out.matches = {};
        for (const g of GROUPS) {
          const t = new Set((theirs[g] || []).map(x => x.toLowerCase()));
          out.matches[g] = (mine[g] || []).filter(x => t.has(x.toLowerCase()));
        }
      }
      return out;
    }
  };
}
module.exports = { createIdeas, clean };

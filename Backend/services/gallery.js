'use strict';
/* Photos and videos added from the site (saved in Database/assets/images/uploads) + editable captions.
   Metadata lives in Database/data/gallery.json. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const TYPES = { 'image/jpeg': ['.jpg', 'image'], 'image/png': ['.png', 'image'], 'image/webp': ['.webp', 'image'], 'image/gif': ['.gif', 'image'], 'image/avif': ['.avif', 'image'],
  'video/mp4': ['.mp4', 'video'], 'video/quicktime': ['.mov', 'video'], 'video/webm': ['.webm', 'video'] };
const MAX_BYTES = 150 * 1024 * 1024;

function createGallery(dataDir, uploadDir, maxBytes = MAX_BYTES) {
  fs.mkdirSync(dataDir, { recursive: true });
  const file = path.join(dataDir, 'gallery.json');
  let db = { items: [], captions: {}, dates: {} };
  try { db = { ...db, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch (e) { /* first run */ }
  const save = () => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 2) + '\n'); fs.renameSync(tmp, file); };
  const cleanCap = s => String(s || '').trim().slice(0, 300);
  return {
    list: () => ({ items: db.items, captions: db.captions, dates: db.dates }),
    /* streams a request body to disk; resolves with the new item */
    receive(req, by, today) {
      return new Promise((resolve, reject) => {
        const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        const t = TYPES[mime]; if (!t) return reject(Object.assign(new Error('Only photos (jpg, png, webp, gif) and videos (mp4, mov, webm) can be added.'), { code: 415 }));
        const len = +req.headers['content-length'] || 0;
        if (len > maxBytes) return reject(Object.assign(new Error(`That file is too big (${Math.floor(maxBytes / 1048576)} MB max).`), { code: 413 }));
        fs.mkdirSync(uploadDir, { recursive: true });
        const name = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}${t[0]}`;
        const dest = path.join(uploadDir, name), out = fs.createWriteStream(dest);
        let n = 0, failed = false;
        const fail = err => { if (failed) return; failed = true; out.destroy(); fs.rm(dest, { force: true }, () => {}); reject(err); };
        req.on('data', c => { n += c.length; if (n > maxBytes) { fail(Object.assign(new Error(`That file is too big (${Math.floor(maxBytes / 1048576)} MB max).`), { code: 413 })); req.destroy(); } });
        req.on('error', fail); req.on('aborted', () => fail(Object.assign(new Error('Upload stopped.'), { code: 400 })));
        out.on('error', fail);
        out.on('finish', () => {
          if (failed) return;
          if (!n) return fail(Object.assign(new Error('Empty file.'), { code: 400 }));
          const item = { id: name.replace(/\.[^.]+$/, ''), src: 'uploads/' + name, type: t[1], caption: '', by, date: today, at: Date.now() };
          db.items.push(item); save(); resolve(item);
        });
        req.pipe(out);
      });
    },
    /* caption (and optionally the date) for an upload or for any photo already on the site */
    setCaption(src, caption, date) {
      src = String(src || '');
      const it = db.items.find(x => x.src === src);
      if (it) { it.caption = cleanCap(caption); if (date !== undefined && (date === '' || /^\d{4}-\d{2}-\d{2}$/.test(date))) it.date = date; }
      else if (/^[\w ./()-]{1,160}$/.test(src) && !src.includes('..')) {
        db.captions[src] = cleanCap(caption);
        if (date !== undefined && (date === '' || /^\d{4}-\d{2}-\d{2}$/.test(date))) db.dates[src] = date;
      } else return false;
      save(); return true;
    },
    remove(id) {
      const i = db.items.findIndex(x => x.id === id); if (i < 0) return false;
      const [it] = db.items.splice(i, 1); fs.rm(path.join(uploadDir, path.basename(it.src)), { force: true }, () => {}); save(); return true;
    }
  };
}
module.exports = { createGallery, MAX_BYTES };

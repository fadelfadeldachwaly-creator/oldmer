'use strict';
/* Lists the songs (Database/songs) and extra photos (Database/assets/images). */
const fs = require('node:fs');
const path = require('node:path');
const VIDEO_EXT = new Set(['.mp4', '.mov', '.webm']);
const { AUDIO_EXT, IMAGE_EXT, naturalSort } = require('../utils/js/helpers');
function cleanTitle(file) {
  return file.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}\s*[-._)\s]+(?=\D)/, '').replace(/\s+/g, ' ').trim();
}
function scanSongs(songsDir) {
  const dir = songsDir; const groups = [];
  let entries = []; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return groups; }
  const tracksIn = (rel, abs) => {
    let fs2 = []; try { fs2 = fs.readdirSync(abs, { withFileTypes: true }); } catch (e) { return []; }
    return fs2.filter(f => f.isFile() && !f.name.startsWith('.') && AUDIO_EXT.has(path.extname(f.name).toLowerCase())).map(f => f.name).sort(naturalSort)
      .map(name => ({ title: cleanTitle(name), url: '/songs/' + [rel, name].filter(Boolean).map(encodeURIComponent).join('/') }));
  };
  for (const e of entries.filter(e => e.isDirectory() && !e.name.startsWith('.'))) {
    const tracks = tracksIn(e.name, path.join(dir, e.name));
    groups.push({ id: e.name, name: e.name.replace(/[_-]+/g, ' ').trim(), tracks });
  }
  groups.sort((a, b) => (/^random$/i.test(a.name) ? 1 : 0) - (/^random$/i.test(b.name) ? 1 : 0) || naturalSort(a.name, b.name));
  const loose = tracksIn('', dir); if (loose.length) groups.push({ id: '_', name: 'Songs', tracks: loose });
  return groups;
}
function scanMedia(imagesDir) {
  const out = [];
  const walk = (rel) => {
    let es = []; try { es = fs.readdirSync(path.join(imagesDir, rel), { withFileTypes: true }); } catch (e) { return; }
    for (const e of es) {
      if (e.name.startsWith('.')) continue;
      if (e.isFile() && (IMAGE_EXT.has(path.extname(e.name).toLowerCase()) || VIDEO_EXT.has(path.extname(e.name).toLowerCase()))) out.push((rel ? rel + '/' : '') + e.name);
      else if (e.isDirectory() && rel === '' && e.name === 'photos') walk('photos');
    }
  };
  walk(''); return out.filter(n => !/^fawzeya/i.test(path.basename(n))).sort(naturalSort);
}


module.exports = { scanSongs, scanMedia, cleanTitle };

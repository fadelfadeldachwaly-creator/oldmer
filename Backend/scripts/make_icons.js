'use strict';
/* Draws the app icons into Database/assets/icons.   node Backend/scripts/make_icons.js */
const fs = require('node:fs');
const path = require('node:path');
const { Canvas } = require('../services/png');
const out = path.join(__dirname, '..', '..', 'Database', 'assets', 'icons');
fs.mkdirSync(out, { recursive: true });
function icon(size, file, pad) {
  const c = new Canvas(size, size > 256 ? 2 : 3);
  c.rect([142, 34, 52]);
  if (!pad) { c.circle(0.5, 0.5, 0.5, [0, 0, 0], 0); }
  c.circle(0.5, 0.5, pad ? 0.30 : 0.36, [255, 233, 228], 0.16);
  c.heart(0.5, 0.52, pad ? 0.2 : 0.26, [255, 240, 236]);
  fs.writeFileSync(path.join(out, file), c.toPng());
}
icon(192, 'icon-192.png', false); icon(512, 'icon-512.png', false); icon(512, 'icon-maskable-512.png', true);
console.log('icons written to', out);

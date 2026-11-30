'use strict';
/* Safe static file serving with HTTP Range (needed for audio/video seeking). */
const fs = require('node:fs');
const path = require('node:path');
const { MIME } = require('../utils/js/helpers');
function resolveSafe(baseDir, rest) {
  let parts; try { parts = rest.split('/').map(decodeURIComponent); } catch (e) { return null; }
  if (parts.some(p => !p || p === '.' || p === '..' || p.startsWith('.') || /[\0\\]/.test(p))) return null;
  const full = path.join(baseDir, ...parts);
  try {
    const real = fs.realpathSync(full), realBase = fs.realpathSync(baseDir);
    if (!real.startsWith(realBase + path.sep)) return null;
    return fs.statSync(real).isFile() ? real : null;
  } catch (e) { return null; }
}
function serveFile(req, res, file, cache) {
  const st = fs.statSync(file); const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': cache, 'Last-Modified': st.mtime.toUTCString() };
  let start = 0, end = st.size - 1, code = 200;
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (r && (r[1] || r[2])) {
    if (r[1] === '') { start = Math.max(0, st.size - +r[2]); } else { start = +r[1]; if (r[2]) end = Math.min(end, +r[2]); }
    if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    code = 206; h['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
  }
  h['Content-Length'] = end - start + 1;
  res.writeHead(code, h);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
}


module.exports = { resolveSafe, serveFile };

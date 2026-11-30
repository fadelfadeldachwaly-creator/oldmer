'use strict';
/* Tiny PNG writer + drawing helpers (no packages). Used for the pattern picture and the app icons. */
const zlib = require('node:zlib');

function crc32(buf) { return zlib.crc32 ? zlib.crc32(buf) : slowCrc(buf); }
function slowCrc(buf) { let c, crc = ~0; for (const b of buf) { c = (crc ^ b) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}
/* rgba: Buffer of w*h*4 */
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* A canvas that draws at 3x and averages down, so edges are smooth. */
class Canvas {
  constructor(size, ss = 3) { this.size = size; this.ss = ss; this.N = size * ss; this.px = Buffer.alloc(this.N * this.N * 4); }
  _blend(i, [r, g, b], a) {
    const p = this.px, ia = 1 - a, pa = p[i + 3] / 255, oa = a + pa * ia;
    if (oa <= 0) return;
    p[i] = (r * a + p[i] * pa * ia) / oa; p[i + 1] = (g * a + p[i + 1] * pa * ia) / oa; p[i + 2] = (b * a + p[i + 2] * pa * ia) / oa; p[i + 3] = oa * 255;
  }
  /* shape(x,y) in 0..1 coordinates returns true when the pixel is inside */
  paint(color, alpha, inside, bbox) {
    const N = this.N, [x0, y0, x1, y1] = bbox || [0, 0, 1, 1];
    for (let y = Math.max(0, Math.floor(y0 * N)); y < Math.min(N, Math.ceil(y1 * N)); y++)
      for (let x = Math.max(0, Math.floor(x0 * N)); x < Math.min(N, Math.ceil(x1 * N)); x++)
        if (inside((x + .5) / N, (y + .5) / N)) this._blend((y * N + x) * 4, color, alpha);
  }
  rect(color, alpha = 1) { this.paint(color, alpha, () => true); }
  circle(cx, cy, r, color, alpha = 1) { this.paint(color, alpha, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, [cx - r, cy - r, cx + r, cy + r]); }
  ring(cx, cy, r, w, color, alpha = 1) { this.paint(color, alpha, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d <= r && d >= r - w; }, [cx - r, cy - r, cx + r, cy + r]); }
  line(ax, ay, bx, by, w, color, alpha = 1) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9, hw = w / 2;
    this.paint(color, alpha, (x, y) => { let t = ((x - ax) * dx + (y - ay) * dy) / L2; t = Math.max(0, Math.min(1, t)); return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= hw * hw; },
      [Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw]);
  }
  roundedRect(x0, y0, x1, y1, r, color, alpha = 1) {
    this.paint(color, alpha, (x, y) => { const cx = Math.max(x0 + r, Math.min(x1 - r, x)), cy = Math.max(y0 + r, Math.min(y1 - r, y)); return (x - cx) ** 2 + (y - cy) ** 2 <= r * r; }, [x0, y0, x1, y1]);
  }
  heart(cx, cy, s, color, alpha = 1) {
    this.paint(color, alpha, (x, y) => { const u = (x - cx) / s * 1.25, v = -(y - cy) / s * 1.25 + .1; return (u * u + v * v - 1) ** 3 - u * u * v ** 3 <= 0; }, [cx - s * 1.1, cy - s * 1.1, cx + s * 1.1, cy + s * 1.1]);
  }
  toPng() {
    const { size, ss, N, px } = this, out = Buffer.alloc(size * size * 4), n = ss * ss;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const k = ((y * ss + j) * N + x * ss + i) * 4, al = px[k + 3]; r += px[k] * al; g += px[k + 1] * al; b += px[k + 2] * al; a += al; }
      const o = (y * size + x) * 4;
      if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; }
      out[o + 3] = a / n;
    }
    return encodePng(size, size, out);
  }
}
module.exports = { Canvas, encodePng };

// node scripts/make-icons.mjs
// Draws the Duo Kitchens icon (a rose wax seal with a paw print, on blush) as PNGs in public/.
// Pure Node: a tiny rasterizer with 4x supersampling and a minimal PNG encoder.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = new URL('../public/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const BG = hex('#FBEAE6');
const SEAL = hex('#B24C66');
const RIM = hex('#8E3850');
const PAW = hex('#FBEAE6');

const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** Colour at a point in unit space (-1..1), seal scaled by s. */
function shade(x, y, s) {
  const r = Math.hypot(x, y);
  if (r > s) return BG;
  const u = x / s, v = y / s;
  // Paw: one pad and four toes, slightly below centre.
  const paw =
    inEllipse(u, v, 0, 0.22, 0.34, 0.29) ||
    inEllipse(u, v, -0.42, -0.12, 0.13, 0.16) ||
    inEllipse(u, v, -0.15, -0.34, 0.13, 0.16) ||
    inEllipse(u, v, 0.15, -0.34, 0.13, 0.16) ||
    inEllipse(u, v, 0.42, -0.12, 0.13, 0.16);
  if (paw) return PAW;
  return r > s * 0.92 ? RIM : SEAL;
}

function render(size, sealScale) {
  const SS = 4;
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const fx = ((x + (sx + 0.5) / SS) / size) * 2 - 1;
          const fy = ((y + (sy + 0.5) / SS) / size) * 2 - 1;
          const c = shade(fx, fy, sealScale);
          for (let ch = 0; ch < 3; ch++) acc[ch] += c[ch];
        }
      const i = (y * size + x) * 4;
      for (let ch = 0; ch < 3; ch++) px[i + ch] = Math.round(acc[ch] / (SS * SS));
      px[i + 3] = 255;
    }
  return png(size, size, px);
}

// --- Minimal PNG encoder (RGBA, no interlace) ---
const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// Full-bleed squares: iOS and Android round the corners. Maskable keeps the seal in the safe zone.
writeFileSync(new URL('apple-touch-icon.png', OUT), render(180, 0.72));
writeFileSync(new URL('icon-192.png', OUT), render(192, 0.72));
writeFileSync(new URL('icon-512.png', OUT), render(512, 0.72));
writeFileSync(new URL('icon-maskable-512.png', OUT), render(512, 0.56));
console.log('icons written to public/');

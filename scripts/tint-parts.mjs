import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve('public/images/parts');
const SHOES = [
  ['cardenal', '#d92b2b', '#ff2d87'],
  ['tucan', '#f2b705', '#ff7a00'],
  ['guacamaya', '#f26419', '#3b82f6'],
  ['condor', '#232323', '#d4a359'],
  ['flamenco', '#f4a0a0', '#ef4444'],
  ['toche', '#a4885e', '#e07a5f'],
  ['colibri', '#22b573', '#a3e635'],
  ['mirla', '#1c1c1e', '#8b5cf6'],
  ['garza', '#e8eef2', '#0ea5e9'],
  ['loro', '#2f9e44', '#f59f00'],
  ['aguila', '#8b5a2b', '#fb923c'],
  ['tangara', '#3b82f6', '#a855f7'],
  ['bienteveo', '#eab308', '#facc15'],
];
// part -> [source file, which palette color drives it, original hue center]
const PARTS = [
  ['corte', 'corte-cut.webp', 'main', 352],
  ['forro', 'forro-cut.webp', 'main', 352],
  ['amortiguacion', 'amortiguacion-cut.webp', 'sun', 338],
];

function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (mx === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

const wrapDelta = (a, b) => ((a - b + 540) % 360) - 180;

async function tint(src, dest, targetHex, origCenter) {
  const [th, ts, tl] = hexToHsl(targetHex);
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const c = info.channels;
  for (let i = 0; i < data.length; i += c) {
    if (data[i + 3] === 0) continue;
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    if (mx === mn) continue;
    const d = mx - mn;
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (s < 0.22 || l < 0.07) continue; // keep creams/greys/highlights/dark interiors untouched
    let h;
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (mx === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
    let nh, ns, nl;
    if (ts < 0.15) {
      nh = th; ns = s * 0.16; nl = l * 0.55;
    } else {
      nh = (th + wrapDelta(h, origCenter) * 0.4 + 360) % 360;
      ns = Math.min(0.9, s * (0.4 + ts * 0.6));
      nl = l * 0.55 + tl * 0.45;
    }
    const [nr, ng, nb] = hslToRgb(nh, ns, nl);
    data[i] = Math.round(nr); data[i + 1] = Math.round(ng); data[i + 2] = Math.round(nb);
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: c } })
    .webp({ quality: 86, effort: 4 })
    .toFile(dest);
}

for (const [id, main, sun] of SHOES) {
  const dir = path.join(ROOT, id);
  await fs.mkdir(dir, { recursive: true });
  for (const [part, file, which, center] of PARTS) {
    await tint(path.join(ROOT, file), path.join(dir, `${part}-cut.webp`), which === 'main' ? main : sun, center);
  }
  console.log(id, 'ok');
}

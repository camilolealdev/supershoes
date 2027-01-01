import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const SRC = path.resolve('public/images/exploded');
const DST = path.resolve('public/images/parts');
const PARTS = ['corte', 'forro', 'plantilla', 'amortiguacion', 'suela'];

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Magenta chroma key -> alpha on raw RGBA data (in place). */
function keyoutMagenta(data, w, h, c) {
  const px = (x, y) => (y * w + x) * c;
  const rs = [], gs = [], bs = [];
  const N = 24;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    for (const [cx, cy] of [[x, y], [w - 1 - x, y], [x, h - 1 - y], [w - 1 - x, h - 1 - y]]) {
      const i = px(cx, cy);
      rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]);
    }
  }
  const K = [median(rs), median(gs), median(bs)];
  const isBg = (x, y) => {
    const i = px(x, y);
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (Math.hypot(r - K[0], g - K[1], b - K[2]) < 48) return true;
    // magenta window only (protects violet subjects like Tangara's air cushion)
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx - mn < 30) return false;
    const s = (mx - mn) / (255 - Math.abs(mx + mn - 255));
    let h;
    if (mx === r) h = ((g - b) / (mx - mn) + (g < b ? 6 : 0)) * 60;
    else if (mx === g) h = ((b - r) / (mx - mn) + 2) * 60;
    else h = ((r - g) / (mx - mn) + 4) * 60;
    return h >= 287 && h <= 317 && s > 0.7;
  };
  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const idx = y * w + x;
    if (bg[idx] || !isBg(x, y)) return;
    bg[idx] = 1; queue[tail++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w, y = (idx - x) / w;
    push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
  }
  const anyBg = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isBg(x, y)) anyBg[y * w + x] = 1;
  let near = new Uint8Array(anyBg);
  for (let pass = 0; pass < 2; pass++) {
    const next = new Uint8Array(near);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (near[idx] || (x > 0 && near[idx - 1]) || (x < w - 1 && near[idx + 1]) || (y > 0 && near[idx - w]) || (y < h - 1 && near[idx + w])) next[idx] = 1;
    }
    near = next;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * c;
      if (anyBg[idx]) { data[i + 3] = 0; continue; }
      if (!near[idx]) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const mnRB = Math.min(r, b);
      let a;
      if (mnRB > 165) {
        const m = Math.max(0, (mnRB - g) / 255);
        a = Math.max(0, Math.min(1, 1 - m * 1.7));
      } else {
        const d = Math.hypot(r - K[0], g - K[1], b - K[2]);
        a = Math.max(0, Math.min(1, (d - 6) / 48));
      }
      data[i + 3] = Math.round(a * 255);
      if (a > 0.02 && a < 0.98) {
        for (let ch = 0; ch < 3; ch++) {
          data[i + ch] = Math.max(0, Math.min(255, Math.round((data[i + ch] - (1 - a) * K[ch]) / a)));
        }
      } else if (a <= 0.02) data[i + 3] = 0;
    }
  }
}

async function sliceOne(file, id) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  keyoutMagenta(data, w, h, c);
  // fade magenta spill pixels at edges (hue window, protects violet subjects below 285)
  for (let i = 0; i < data.length; i += c) {
    if (data[i + 3] === 0) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx - mn < 40) continue;
    const s = (mx - mn) / (255 - Math.abs(mx + mn - 255));
    if (s < 0.45) continue;
    let hue;
    if (mx === r) hue = ((g - b) / (mx - mn) + (g < b ? 6 : 0)) * 60;
    else if (mx === g) hue = ((b - r) / (mx - mn) + 2) * 60;
    else hue = ((r - g) / (mx - mn) + 4) * 60;
    if (hue >= 285 && hue <= 322) data[i + 3] = Math.round(data[i + 3] * 0.3);
  }

  // row occupancy -> segments separated by near-empty rows
  const occ = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (data[(y * w + x) * c + 3] > 16) n++;
    occ[y] = n;
  }
  const thresh = Math.max(2, Math.round(w * 0.004));
  let segs = [];
  let start = -1;
  for (let y = 0; y <= h; y++) {
    const on = y < h && occ[y] > thresh;
    if (on && start < 0) start = y;
    if (!on && start >= 0) { segs.push([start, y]); start = -1; }
  }
  segs = segs.filter(([a, b]) => b - a >= 18);
  // merge across smallest gaps until 5 remain
  while (segs.length > 5) {
    let best = 0, bestGap = Infinity;
    for (let i = 0; i < segs.length - 1; i++) {
      const gap = segs[i + 1][0] - segs[i][1];
      if (gap < bestGap) { bestGap = gap; best = i; }
    }
    segs.splice(best, 2, [segs[best][0], segs[best + 1][1]]);
  }
  if (segs.length === 4) {
    // split the tallest segment at its emptiest inner row (two layers touching)
    let ti = 0;
    for (let i = 1; i < 4; i++) if (segs[i][1] - segs[i][0] > segs[ti][1] - segs[ti][0]) ti = i;
    const [a, b] = segs[ti];
    const lo = a + Math.floor((b - a) * 0.3), hi = a + Math.floor((b - a) * 0.7);
    let split = lo, minOcc = Infinity;
    for (let y = lo; y <= hi; y++) if (occ[y] < minOcc) { minOcc = occ[y]; split = y; }
    segs.splice(ti, 1, [a, split], [split, b]);
    console.log(`${id}: split tallest segment at row ${split}`);
  }
  if (segs.length !== 5) {
    console.log(`${id}: ${segs.length} segments found, falling back to equal bands`);
    segs = Array.from({ length: 5 }, (_, i) => [Math.floor((h * i) / 5), Math.floor((h * (i + 1)) / 5)]);
  }

  const base = sharp(data, { raw: { width: w, height: h, channels: c } });
  const outDir = path.join(DST, id);
  await fs.mkdir(outDir, { recursive: true });
  for (let i = 0; i < 5; i++) {
    let [y0, y1] = segs[i];
    y0 = Math.max(0, y0 - 3); y1 = Math.min(h, y1 + 3);
    // x bounds within the band
    let x0 = w, x1 = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * c + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
      }
    }
    if (x1 <= x0) { x0 = 0; x1 = w - 1; }
    x0 = Math.max(0, x0 - 4); x1 = Math.min(w - 1, x1 + 4);
    await sharp(data, { raw: { width: w, height: h, channels: c } })
      .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 })
      .webp({ quality: 88, effort: 4 })
      .toFile(path.join(outDir, `${PARTS[i]}-cut.webp`));
  }
  console.log(`${id}: sliced ${segs.map(([a, b]) => b - a).join(',')}`);
  void base;
}

const files = (await fs.readdir(SRC)).filter((f) => f.endsWith('.webp'));
for (const f of files) await sliceOne(path.join(SRC, f), f.replace(/\.webp$/, ''));

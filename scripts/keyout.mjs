import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve('public/images');

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

async function keyout(src, dest) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const px = (x, y) => (y * w + x) * c;

  // key color from corners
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
    const mn = Math.min(r, b);
    if (r > 100 && b > 100 && g < 0.58 * mn && r - g > 55 && b - g > 55) return true;
    const d = Math.hypot(r - K[0], g - K[1], b - K[2]);
    return d < 42;
  };

  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const idx = y * w + x;
    if (bg[idx] || !isBg(x, y)) return;
    bg[idx] = 1;
    queue[tail++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w, y = (idx - x) / w;
    push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
  }

  const distK = (x, y) => {
    const i = px(x, y);
    return Math.hypot(data[i] - K[0], data[i + 1] - K[1], data[i + 2] - K[2]);
  };

  // any magenta pixel is background, even enclosed holes between laces
  const anyBg = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isBg(x, y)) anyBg[y * w + x] = 1;
  // near band = bg dilated by 2
  let nearBand = new Uint8Array(anyBg);
  for (let pass = 0; pass < 2; pass++) {
    const next = new Uint8Array(nearBand);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (nearBand[idx] || (x > 0 && nearBand[idx - 1]) || (x < w - 1 && nearBand[idx + 1]) || (y > 0 && nearBand[idx - w]) || (y < h - 1 && nearBand[idx + w])) next[idx] = 1;
    }
    nearBand = next;
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * c;
      if (anyBg[idx]) { data[i + 3] = 0; continue; }
      if (!nearBand[idx]) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const mnRB = Math.min(r, b);
      let a;
      if (mnRB > 165) {
        // bright edge blends: alpha from magenta excess, then un-blend the key color
        const m = Math.max(0, (mnRB - g) / 255);
        a = Math.max(0, Math.min(1, 1 - m * 1.7));
      } else {
        const d = distK(x, y);
        a = Math.max(0, Math.min(1, (d - 6) / 48));
      }
      data[i + 3] = Math.round(a * 255);
      if (a > 0.02 && a < 0.98) {
        for (let ch = 0; ch < 3; ch++) {
          const fg = (data[i + ch] - (1 - a) * K[ch]) / a;
          data[i + ch] = Math.max(0, Math.min(255, Math.round(fg)));
        }
      } else if (a <= 0.02) {
        data[i + 3] = 0;
      }
    }
  }

  await sharp(data, { raw: { width: w, height: h, channels: c } })
    .webp({ quality: 90, effort: 4 })
    .toFile(dest);
  return path.basename(dest);
}

for (const dir of ['shoes', 'parts']) {
  const srcDir = path.join(ROOT, 'magenta', dir);
  let files = [];
  try { files = await fs.readdir(srcDir); } catch { console.log(`skip ${dir}`); continue; }
  for (const f of files.filter((x) => x.endsWith('.webp'))) {
    const name = f.replace(/\.webp$/, '');
    console.log(await keyout(path.join(srcDir, f), path.join(ROOT, dir, `${name}-cut.webp`)));
  }
}

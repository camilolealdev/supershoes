import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

// Despill v2: magenta fringe lives at the alpha boundary (key-color spill).
// We only touch pixels near the edge, and repaint them by diffusing the
// nearest clean interior color (BFS inpainting) instead of leaving a pink
// halo. Strongly magenta edge pixels are spill, not shoe: alpha -> 0.
// Legitimate purple/magenta areas away from the edge are never touched.

const targets = [];
async function collect(dir, recursive) {
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory() && recursive) await collect(p, recursive);
    else if (e.isFile() && e.name.endsWith('-cut.webp') && !e.name.endsWith('.tmp.webp')) targets.push(p);
  }
}
await collect(path.resolve('public/images/parts'), true);
await collect(path.resolve('public/images/shoes'), false);

let totalFringe = 0;
let totalHard = 0;
let done = 0;

for (const file of targets) {
  try {
    const buf = await fs.readFile(file);
    const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h, channels: c } = info;
    const N = w * h;
    const at = (x, y) => (y * w + x) * c;

    // lowAlpha dilated by 3px = "near edge" band
    let near = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (data[i * c + 3] < 200) near[i] = 1;
    for (let pass = 0; pass < 3; pass++) {
      const next = new Uint8Array(near);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (near[idx] || (x > 0 && near[idx - 1]) || (x < w - 1 && near[idx + 1]) || (y > 0 && near[idx - w]) || (y < h - 1 && near[idx + w])) next[idx] = 1;
      }
      near = next;
    }

    const fringe = new Uint8Array(N);
    const magScore = (i) => {
      const p = i * c;
      return Math.min(data[p], data[p + 2]) - data[p + 1];
    };
    for (let i = 0; i < N; i++) {
      if (data[i * c + 3] === 0 || !near[i]) continue;
      const m = magScore(i);
      if (m > 28) fringe[i] = 1;
    }

    let hard = 0;
    for (let i = 0; i < N; i++) if (fringe[i] && magScore(i) > 90) { data[i * c + 3] = 0; hard++; }

    // BFS inpainting: clean boundary pixels are sources; fill fringe inward-out
    const filled = new Uint8Array(N);
    const queue = new Int32Array(N);
    let head = 0, tail = 0;
    const isClean = (idx) => data[idx * c + 3] > 0 && !fringe[idx];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (!isClean(idx)) continue;
      if ((x > 0 && fringe[idx - 1]) || (x < w - 1 && fringe[idx + 1]) || (y > 0 && fringe[idx - w]) || (y < h - 1 && fringe[idx + w])) {
        queue[tail++] = idx;
      }
    }
    let fixed = 0;
    const tryFill = (from, to) => {
      if (filled[to] || !fringe[to] || data[to * c + 3] === 0) return;
      const fp = from * c, tp = to * c;
      data[tp] = data[fp]; data[tp + 1] = data[fp + 1]; data[tp + 2] = data[fp + 2];
      filled[to] = 1;
      fixed++;
      queue[tail++] = to;
    };
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w, y = (idx - x) / w;
      if (x > 0) tryFill(idx, idx - 1);
      if (x < w - 1) tryFill(idx, idx + 1);
      if (y > 0) tryFill(idx, idx - w);
      if (y < h - 1) tryFill(idx, idx + w);
    }

    totalFringe += fixed;
    totalHard += hard;
    const outBuf = await sharp(data, { raw: { width: w, height: h, channels: c } })
      .webp({ quality: 90, effort: 4 })
      .toBuffer();
    await fs.writeFile(file, outBuf);
    done++;
  } catch (e) { console.log('skip', file, e.code || e.message); }
}
console.log(`defringe2: ${done} files, ${totalFringe} fringe pixels repainted, ${totalHard} hard-spill pixels removed`);

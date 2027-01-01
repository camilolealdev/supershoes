import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve('public/images/parts');
const dirs = await fs.readdir(ROOT, { withFileTypes: true });
let count = 0;
for (const d of dirs) {
  if (!d.isDirectory()) continue;
  const dirPath = path.join(ROOT, d.name);
  for (const f of await fs.readdir(dirPath)) {
    if (!f.endsWith('-cut.webp') || f.endsWith('.tmp.webp')) continue;
    const file = path.join(dirPath, f);
    try {
    const inputBuf = await fs.readFile(file);
    const { data, info } = await sharp(inputBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const c = info.channels;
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
    const outBuf = await sharp(data, { raw: { width: info.width, height: info.height, channels: c } })
      .webp({ quality: 88, effort: 4 })
      .toBuffer();
    await fs.writeFile(file, outBuf);
    count++;
    } catch (e) { console.log('skip', f, e.code || e.message); }
  }
}
console.log('defringed', count, 'files');

// usage: bun tools/flicker-count.ts <dir of png shots>
// Counts pet-colored pixels per shot in the bottom strip, by hue: crab red, duck yellow, cat orange.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readdirSync } from 'node:fs';

const dir = process.argv[2]!;
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.png'))
  .sort();
const rows: { crab: number; duck: number; cat: number }[] = [];
for (const f of files) {
  const img = await loadImage(`${dir}/${f}`);
  const stripH = 100;
  const c = createCanvas(img.width, stripH);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, img.height - stripH, img.width, stripH, 0, 0, img.width, stripH);
  const d = ctx.getImageData(0, 0, img.width, stripH).data;
  const n = { crab: 0, duck: 0, cat: 0 };
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!];
    if (r > 170 && g < 90 && b < 90) {
      n.crab++;
    } else if (r > 200 && g > 170 && b < 110) {
      n.duck++;
    } else if (r > 200 && g > 100 && g <= 170 && b < 100) {
      n.cat++;
    }
  }
  rows.push(n);
}
for (const k of ['crab', 'duck', 'cat'] as const) {
  const v = rows.map((r) => r[k]);
  const med = [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
  const low = v.filter((x) => med > 50 && x < med * 0.15).length;
  console.log(
    k.padEnd(5),
    'median',
    med,
    'min',
    Math.min(...v),
    'shots near zero:',
    low,
    '/',
    v.length,
    '|',
    v.join(' '),
  );
}

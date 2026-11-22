import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readdirSync } from 'node:fs';
const dir = process.argv[2]!;
let best = { x: 0, f: '', w: 0 };
let bestL = { x: 1e9, f: '' };
for (const f of readdirSync(dir)
  .filter((n) => n.endsWith('.png'))
  .sort()) {
  const img = await loadImage(`${dir}/${f}`);
  const h = 100;
  const c = createCanvas(img.width, h);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, img.height - h, img.width, h, 0, 0, img.width, h);
  const d = ctx.getImageData(0, 0, img.width, h).data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!];
      const pet = (r > 170 && g < 90 && b < 90) || (r > 200 && g > 100 && b < 110);
      if (!pet) {
        continue;
      }
      if (x > best.x) {
        best = { x, f, w: img.width };
      }
      if (x < bestL.x) {
        bestL = { x, f };
      }
    }
  }
}
console.log('rightmost pet pixel', best, 'leftmost', bestL);

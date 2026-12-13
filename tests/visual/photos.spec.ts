/* Les photos servies sont recompressées en WebP : on vérifie qu'elles restent fidèles aux originales. */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const data = (type: string, path: string) => `data:image/${type};base64,${readFileSync(path).toString('base64')}`;

for (const name of ['nuit', 'jour']) {
  test(`photo ${name} : fidèle à l’originale`, async ({ page }) => {
    const sources = [data('jpeg', `design-preview/d-horizon-liquid/img/${name}.jpg`), data('webp', `public/img/${name}.webp`)];
    const { psnr, sizes } = await page.evaluate(async (urls) => {
      const read = async (url: string) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        return { size: `${image.width}x${image.height}`, pixels: context.getImageData(0, 0, image.width, image.height).data };
      };
      const [a, b] = [await read(urls[0]!), await read(urls[1]!)];
      let error = 0;
      for (let i = 0; i < a.pixels.length; i += 4)
        for (let c = 0; c < 3; c++) error += (a.pixels[i + c]! - b.pixels[i + c]!) ** 2;
      return { psnr: 10 * Math.log10(255 ** 2 / (error / (a.pixels.length * 0.75))), sizes: [a.size, b.size] };
    }, sources);
    console.log(`${name} : PSNR ${psnr.toFixed(1)} dB`);
    expect(sizes[1]).toBe(sizes[0]);
    /* Au-delà de 36 dB, l'écart n'est pas perceptible à l'œil. */
    expect(psnr).toBeGreaterThan(36);
  });
}

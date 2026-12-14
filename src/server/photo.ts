/* Traitement des images importées. Rien de ce que le visiteur envoie n'est gardé tel quel : l'image est
   décodée puis réécrite en JPEG, ce qui retire les métadonnées (position GPS, appareil) et tout contenu
   glissé dans le fichier. */
import 'server-only';
import sharp from 'sharp';
import { cropRect, PHOTO, type Crop, type Shape } from '@/features/cv/photo';

/* Peu de mémoire : un seul fil de calcul, pas de cache entre deux images. */
sharp.concurrency(1);
sharp.cache(false);

export class PhotoError extends Error {
  constructor(public code: 'TOO_BIG' | 'FORMAT' | 'TOO_SMALL' | 'UNREADABLE') { super(code); }
}

/* Les premiers octets décident avant tout décodage : SVG, GIF, HEIC, TIFF… ne sont jamais ouverts. */
function accepted(data: Buffer) {
  const jpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  const png = data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP';
  return jpeg || png || webp;
}

/* 40 millions de pixels : au-delà, un petit fichier pourrait occuper toute la mémoire. */
const open = (data: Buffer) => sharp(data, { limitInputPixels: 40_000_000, failOn: 'error', animated: false });

const jpeg = { quality: 86, mozjpeg: true } as const;

/* La copie gardée pour recadrer : redressée, réduite, sur fond blanc. */
export async function normalize(data: Buffer): Promise<{ source: Buffer; width: number; height: number }> {
  if (data.length > PHOTO.maxBytes) throw new PhotoError('TOO_BIG');
  if (!accepted(data)) throw new PhotoError('FORMAT');
  let result: { data: Buffer; info: { width: number; height: number } };
  try {
    result = await open(data).rotate()
      .resize({ width: PHOTO.sourceSide, height: PHOTO.sourceSide, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).toColorspace('srgb').jpeg(jpeg).toBuffer({ resolveWithObject: true });
  } catch {
    throw new PhotoError('UNREADABLE');
  }
  const { width, height } = result.info;
  if (Math.min(width, height) < PHOTO.minSide) throw new PhotoError('TOO_SMALL');
  return { source: result.data, width, height };
}

/* Le carré choisi dans la copie gardée. */
export async function crop(source: Buffer, choice: Crop): Promise<Buffer> {
  const { width, height } = await open(source).metadata();
  const { left, top, size } = cropRect(width!, height!, choice);
  return open(source).extract({ left, top, width: size, height: size }).resize(PHOTO.outputSide, PHOTO.outputSide).jpeg(jpeg).toBuffer();
}

/* Word ne sait pas arrondir une image : la forme est découpée ici, avec des coins transparents. */
export async function shaped(image: Buffer, shape: Shape): Promise<{ data: Buffer; width: number; height: number }> {
  const side = 400;
  const width = shape === 'portrait' ? side * 0.8 : side;
  const radius = shape === 'circle' ? side / 2 : shape === 'rounded' ? side * 0.12 : side * 0.04;
  const mask = Buffer.from(`<svg width="${width}" height="${side}"><rect width="${width}" height="${side}" rx="${radius}" fill="#fff"/></svg>`);
  const data = await open(image).resize(width, side, { fit: 'cover' }).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  return { data, width, height: side };
}

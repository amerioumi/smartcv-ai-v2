/* Images fabriquées pour les tests : un personnage dessiné, jamais la photo d'une vraie personne. */
import sharp from 'sharp';

export const MARK = 'MARQUEUR-GPS-PRIVE';

const drawing = (width: number, height: number) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
  <rect width="100" height="100" fill="#8fb8de"/><rect width="18" height="100" fill="#e0a43b"/><rect x="82" width="18" height="100" fill="#3b8f6a"/>
  <ellipse cx="50" cy="104" rx="36" ry="34" fill="#2b3a55"/><circle cx="50" cy="44" r="21" fill="#f1c7a3"/>
  <path d="M29 44a21 21 0 0 1 42 0c-8-2-14-6-18-11-5 6-13 10-24 11z" fill="#4a2f22"/>
  <circle cx="43" cy="46" r="2.4" fill="#222"/><circle cx="57" cy="46" r="2.4" fill="#222"/><path d="M43 55q7 5 14 0" stroke="#7a3f34" stroke-width="2" fill="none"/>
</svg>`);

/* Avec une métadonnée reconnaissable, pour vérifier qu'elle ne survit pas à l'import. */
export const portrait = (width = 900, height = 1200, format: 'jpeg' | 'png' | 'webp' = 'jpeg') =>
  sharp(drawing(width, height)).resize(width, height).withExif({ IFD0: { Copyright: MARK } }).toFormat(format).toBuffer();

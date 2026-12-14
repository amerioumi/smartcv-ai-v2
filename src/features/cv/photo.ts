/* La photo d'un CV : limites, cadrage et forme selon le modèle. Partagé entre le navigateur et le serveur,
   pour que le cadre montré à l'écran soit exactement celui qui est découpé. */
import type { Model } from './model';

export const PHOTO = {
  types: ['image/jpeg', 'image/png', 'image/webp'],
  maxBytes: 8 * 1024 * 1024,
  minSide: 200,
  maxZoom: 4,
  /* Côté le plus long de la copie gardée pour pouvoir recadrer, et côté du carré affiché. */
  sourceSide: 1200,
  outputSide: 600,
} as const;

/* `cx`, `cy` : centre du cadre, en fraction de la largeur et de la hauteur ; `zoom` : 1 = le plus large possible. */
export type Crop = { cx: number; cy: number; zoom: number };
export type CvPhoto = Crop & { rev: string; shown: boolean };

/* Un peu au-dessus du centre : c'est là qu'est le visage sur la plupart des portraits. */
export const DEFAULT_CROP: Crop = { cx: 0.5, cy: 0.45, zoom: 1 };

const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/* Ramène un cadrage à l'intérieur de l'image. */
export function clampCrop(width: number, height: number, crop: Crop): Crop {
  const zoom = between(crop.zoom, 1, PHOTO.maxZoom);
  const side = Math.min(width, height) / zoom;
  return { zoom, cx: between(crop.cx, side / 2 / width, 1 - side / 2 / width), cy: between(crop.cy, side / 2 / height, 1 - side / 2 / height) };
}

/* Le carré à découper, en pixels entiers. */
export function cropRect(width: number, height: number, crop: Crop) {
  const { cx, cy, zoom } = clampCrop(width, height, crop);
  const side = Math.max(1, Math.round(Math.min(width, height) / zoom));
  return { left: between(Math.round(cx * width - side / 2), 0, width - side), top: between(Math.round(cy * height - side / 2), 0, height - side), size: side };
}

export type Shape = 'circle' | 'rounded' | 'portrait';

/* Chaque modèle a sa forme ; la position est réglée dans la feuille de style et dans l'export Word. */
export const PHOTO_SHAPES: Record<Model, Shape> = {
  colonne: 'circle', classique: 'portrait', lateral: 'circle', bandeau: 'circle', filet: 'portrait', compact: 'rounded',
};

export const photoUrl = (cvId: string, rev: string) => `/api/cv/${cvId}/photo?r=${rev}`;
export const sourceUrl = (cvId: string, rev: string) => `/api/cv/${cvId}/photo?source=1&r=${rev}`;

/* L'adresse de la photo à afficher sur la feuille, s'il y en a une et qu'elle n'est pas masquée. */
export const shownPhoto = (cvId: string, photo: CvPhoto | null | undefined) => (photo?.shown ? photoUrl(cvId, photo.rev) : undefined);

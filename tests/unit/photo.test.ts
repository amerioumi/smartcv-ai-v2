import { describe, expect, it } from 'vitest';
import { MODEL_IDS } from '../../src/features/cv/model';
import { clampCrop, cropRect, DEFAULT_CROP, PHOTO, PHOTO_SHAPES, shownPhoto } from '../../src/features/cv/photo';

describe('cadrage de la photo', () => {
  it('prend le plus grand carré, puis le réduit avec l’agrandissement', () => {
    expect(cropRect(900, 1200, { cx: 0.5, cy: 0.5, zoom: 1 })).toEqual({ left: 0, top: 150, size: 900 });
    expect(cropRect(900, 1200, { cx: 0.5, cy: 0.5, zoom: 3 })).toEqual({ left: 300, top: 450, size: 300 });
  });
  it('ne sort jamais de l’image', () => {
    for (const [cx, cy, zoom] of [[0, 0, 1], [1, 1, 4], [-3, 9, 0.2], [0.5, 0.5, 50]] as const) {
      const { left, top, size } = cropRect(1200, 800, { cx, cy, zoom });
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(left + size).toBeLessThanOrEqual(1200);
      expect(top + size).toBeLessThanOrEqual(800);
      expect(size).toBeGreaterThanOrEqual(800 / PHOTO.maxZoom);
    }
    expect(clampCrop(800, 800, { ...DEFAULT_CROP, zoom: 9 }).zoom).toBe(PHOTO.maxZoom);
  });
  it('donne une forme à chaque modèle, et rien à afficher quand la photo est masquée ou absente', () => {
    for (const model of MODEL_IDS) expect(PHOTO_SHAPES[model]).toBeTruthy();
    const photo = { ...DEFAULT_CROP, rev: 'a1', shown: true };
    expect(shownPhoto('x', photo)).toBe('/api/cv/x/photo?r=a1');
    expect(shownPhoto('x', { ...photo, shown: false })).toBeUndefined();
    expect(shownPhoto('x', null)).toBeUndefined();
  });
});

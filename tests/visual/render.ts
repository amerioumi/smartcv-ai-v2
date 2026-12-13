/* Rendu stable des captures.

   Environ une fois sur trente, un processus d'affichage d'Edge dessine tout le texte très légèrement plus
   épais, maquette comme application, et aucun réglage ne l'empêche. Un témoin de texte, identique sur toutes
   les pages, permet de le reconnaître AVANT la capture : on ouvre alors un navigateur neuf. La décision ne
   dépend que du témoin, jamais du résultat de la comparaison, et le seuil ne change pas. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Page } from '@playwright/test';

const FILE = 'tests/visual/__references__/temoin.png';

async function witness(page: Page): Promise<Buffer> {
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.id = 'temoin-rendu';
    box.textContent = 'Préparation aux entretiens — SmartCV AI 0123';
    box.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;width:360px;height:32px;padding:4px;background:#fff;color:#000;font:600 16px Figtree';
    document.body.append(box);
  });
  const image = await page.locator('#temoin-rendu').screenshot();
  await page.evaluate(() => document.getElementById('temoin-rendu')!.remove());
  return image;
}

/* Ouvre une page dont le rendu du texte est le rendu normal. Le témoin normal est enregistré avec les
   références : c'est celui que donnent la majorité de cinq navigateurs neufs. */
export async function openStable<T extends { page: Page; close: () => Promise<void> }>(open: () => Promise<T>): Promise<T> {
  if (!existsSync(FILE)) {
    const seen: Buffer[] = [];
    for (let i = 0; i < 5; i++) {
      const view = await open();
      seen.push(await witness(view.page));
      await view.close();
    }
    const majority = seen.find((image) => seen.filter((other) => other.equals(image)).length >= 3);
    if (!majority) throw new Error('Aucun rendu majoritaire du témoin : mesure impossible.');
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, majority);
  }
  const normal = readFileSync(FILE);
  for (let attempt = 0; attempt < 5; attempt++) {
    const view = await open();
    if (normal.equals(await witness(view.page))) return view;
    await view.close();
  }
  throw new Error('Le témoin diffère dans cinq navigateurs de suite : police ou réglage changé ? Refaire les références.');
}

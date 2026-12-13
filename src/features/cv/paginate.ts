/* Répartition des blocs d'un CV sur des pages A4. Un bloc n'est jamais coupé : il passe à la page suivante. */
export const PAGE = { width: 794, height: 1123 } as const;

export type Block = { key: string; top: number; bottom: number };

/* `blocks` : positions mesurées sur une feuille sans limite de hauteur, dans l'ordre de lecture.
   `padTop` et `padBottom` : marges de la colonne, reprises sur chaque page. */
export function paginate(blocks: Block[], padTop: number, padBottom: number, height: number = PAGE.height): string[][] {
  const pages: string[][] = [[]];
  let offset = 0;
  for (const block of blocks) {
    const current = pages[pages.length - 1]!;
    if (current.length && block.bottom - offset > height - padBottom) {
      offset = block.top - padTop;
      pages.push([block.key]);
    } else current.push(block.key);
  }
  return pages;
}

/* Les colonnes se paginent séparément : la page n de la feuille réunit la page n de chacune. */
export const mergeColumns = (columns: string[][][]): string[][] =>
  Array.from({ length: Math.max(1, ...columns.map((c) => c.length)) }, (_, i) => columns.flatMap((c) => c[i] ?? []));

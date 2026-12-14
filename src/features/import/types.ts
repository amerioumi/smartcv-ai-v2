/* Ce que rend la lecture d'un fichier (scripts/extract.mjs). */
export const FILE = { maxBytes: 5 * 1024 * 1024, accept: '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document' } as const;

export type Line = { text: string; size?: number; x?: number; y?: number; page?: number; heading?: boolean; bullet?: boolean; boxed?: boolean };

export type Extraction = {
  kind: 'pdf' | 'docx';
  /* Inconnu pour Word : la pagination n'existe qu'à l'affichage. */
  pages: number | null;
  lines: Line[];
  /* Texte des en-têtes et pieds de page Word. */
  margins: string[];
  columns: boolean;
  tables: number;
  textboxes: number;
  images: number;
  /* Texte reconnu à partir d'images (document numérisé) ; `truncated` : toutes les pages n'ont pas été lues. */
  ocr?: boolean;
  truncated?: boolean;
  /* Photo proposée, en JPEG encodé en base 64. */
  photo?: string;
};

export const plainText = (file: Extraction) => [...file.margins, ...file.lines.map((l) => l.text.replace(/\t/g, '    '))].join('\n');

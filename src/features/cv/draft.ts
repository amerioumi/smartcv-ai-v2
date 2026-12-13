/* Brouillons de secours. Ils contiennent des données personnelles : effacés dès l'enregistrement
   confirmé, et tous à la déconnexion. */
import { toAccent, toModel, type Cv, type Model } from './model';
import { cvSchema } from './validation';

export type Editable = { content: Cv; model: Model; accent: string };

const PREFIX = 'smartcv-draft:';

export function writeDraft(id: string, value: Editable, base: number) {
  try { localStorage.setItem(PREFIX + id, JSON.stringify({ value, base })); } catch { /* stockage plein ou refusé */ }
}

/* Le brouillon relu est validé comme une saisie : rien d'inattendu n'entre dans l'éditeur. */
export function readDraft(id: string): Editable | null {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFIX + id) ?? 'null') as { value?: Partial<Editable> } | null;
    const content = cvSchema.safeParse(raw?.value?.content);
    const model = toModel(raw?.value?.model), accent = toAccent(raw?.value?.accent);
    return content.success && model && accent ? { content: content.data, model, accent } : null;
  } catch { return null; }
}

export const clearDraft = (id: string) => { try { localStorage.removeItem(PREFIX + id); } catch { /* rien à effacer */ } };

export function clearAllDrafts() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch { /* rien à effacer */ }
}

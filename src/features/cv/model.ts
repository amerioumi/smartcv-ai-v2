export type Experience = { role: string; company: string; period: string; bullets: string };
export type Education = { degree: string; school: string; period: string };
/* Rubrique libre (projets, centres d'intérêt…), avec son propre titre. */
export type Extra = { title: string; text: string };
/* Les trois derniers champs sont facultatifs : les CV enregistrés avant leur ajout restent valides. */
export type Cv = {
  name: string; title: string; email: string; phone: string; city: string; summary: string;
  experiences: Experience[]; education: Education[]; skills: string;
  languages?: string; certifications?: string; extras?: Extra[];
};

export const TEMPLATES = ['colonne', 'classique', 'lateral'] as const;
export const VARIANTS = ['bandeau', 'filet', 'compact'] as const;
export type Template = (typeof TEMPLATES)[number];
export type Variant = (typeof VARIANTS)[number];

export const ACCENTS = [['#1f5fd6', 'Bleu'], ['#243043', 'Ardoise'], ['#0f6b5c', 'Sapin'], ['#8a2f4a', 'Grenat']] as const;

export const lines = (value: string) => value.split('\n').filter((l) => l.trim());
export const extraList = (cv: Cv) => (cv.extras ?? []).filter((e) => e.text.trim());
export const skillList = (value: string) => value.split(',').map((s) => s.trim()).filter(Boolean);

export type Model = Template | Variant;
export const MODEL_IDS: readonly Model[] = [...TEMPLATES, ...VARIANTS];
export const MODEL_NAMES: Record<Model, string> = { colonne: 'Colonne', classique: 'Classique', lateral: 'Latéral', bandeau: 'Bandeau', filet: 'Filet', compact: 'Compact' };

/* Une variante est un habillage du modèle « colonne ». */
export const layoutOf = (model: Model): { template: Template; variant?: Variant } =>
  (VARIANTS as readonly string[]).includes(model) ? { template: 'colonne', variant: model as Variant } : { template: model as Template };

export const toModel = (value: unknown): Model | undefined => MODEL_IDS.find((m) => m === value);
export const toAccent = (value: unknown): string | undefined => ACCENTS.find(([c]) => c === value)?.[0];

export const emptyExperience = (): Experience => ({ role: '', company: '', period: '', bullets: '' });
export const emptyEducation = (): Education => ({ degree: '', school: '', period: '' });

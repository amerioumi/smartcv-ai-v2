export type Experience = { role: string; company: string; period: string; bullets: string };
export type Education = { degree: string; school: string; period: string };
export type Cv = {
  name: string; title: string; email: string; phone: string; city: string; summary: string;
  experiences: Experience[]; education: Education[]; skills: string;
};

export const TEMPLATES = ['colonne', 'classique', 'lateral'] as const;
export const VARIANTS = ['bandeau', 'filet', 'compact'] as const;
export type Template = (typeof TEMPLATES)[number];
export type Variant = (typeof VARIANTS)[number];

export const ACCENTS = [['#1f5fd6', 'Bleu'], ['#243043', 'Ardoise'], ['#0f6b5c', 'Sapin'], ['#8a2f4a', 'Grenat']] as const;

export const lines = (value: string) => value.split('\n').filter((l) => l.trim());
export const skillList = (value: string) => value.split(',').map((s) => s.trim()).filter(Boolean);

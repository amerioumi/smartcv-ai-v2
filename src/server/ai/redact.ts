/* Minimisation : l'identité et les coordonnées ne partent jamais chez le fournisseur. Ce qui reste
   (parcours, compétences, annonce) est débarrassé des adresses, numéros et du nom de la personne. */
import { lines, type Cv } from '@/features/cv/model';

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;
const URL_LIKE = /(?:https?:\/\/|www\.|linkedin\.com|github\.com)\S*/gi;
const PHONE = /(?<![\d\p{L}])(?:\+|00)?\(?\d(?:[ .()-]?\d){8,14}(?!\d)/gu;

export function scrubber(name: string) {
  const parts = [name.trim(), ...name.split(/\s+/)].filter((p) => p.length >= 3).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const own = parts.length ? new RegExp(`(?<![\\p{L}])(?:${parts.join('|')})(?![\\p{L}])`, 'giu') : null;
  return (text: string) => {
    const clean = text.replace(EMAIL, '[coordonnée]').replace(URL_LIKE, '[coordonnée]').replace(PHONE, '[coordonnée]');
    return own ? clean.replace(own, '[candidat]') : clean;
  };
}

export type Profile = {
  title: string; summary: string; skills: string; languages: string; certifications: string;
  experiences: { role: string; company: string; period: string; bullets: string[] }[];
  education: { degree: string; period: string }[];
  extras: { title: string; text: string }[];
};

export function profileOf(cv: Cv): Profile {
  const s = scrubber(cv.name);
  return {
    title: s(cv.title), summary: s(cv.summary), skills: s(cv.skills), languages: s(cv.languages ?? ''), certifications: s(cv.certifications ?? ''),
    experiences: cv.experiences.map((x) => ({ role: s(x.role), company: s(x.company), period: x.period, bullets: lines(x.bullets).map(s) })),
    education: cv.education.map((x) => ({ degree: s(x.degree), period: x.period })),
    extras: (cv.extras ?? []).map((x) => ({ title: s(x.title), text: s(x.text) })),
  };
}

/* Tout ce que le profil affirme, pour le contrôle « rien d'inventé ». */
export const factsOf = (p: Profile) => [p.title, p.summary, p.skills, p.languages, p.certifications,
  ...p.experiences.flatMap((x) => [x.role, x.company, x.period, ...x.bullets]), ...p.education.flatMap((x) => [x.degree, x.period]), ...p.extras.flatMap((x) => [x.title, x.text])].join('\n');

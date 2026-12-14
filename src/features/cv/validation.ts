/* Limites d'un CV : mêmes règles dans l'éditeur (attributs maxLength) et sur le serveur. */
import { z } from 'zod';

export const LIMITS = {
  docName: 120, line: 160, summary: 2000, bullets: 3000, skills: 1500, languages: 600, certifications: 1500, extras: 8, extra: 2000, experiences: 30, education: 20, documents: 50, versions: 20,
} as const;

/* Les caractères de contrôle (hors retour à la ligne et tabulation) abîmeraient le PDF et le fichier Word. */
const clean = (value: string) => value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f￾￿]/g, '');
const str = (max: number) => z.string().max(max * 2).transform(clean).pipe(z.string().max(max));
const line = str(LIMITS.line);

export const cvSchema = z.object({
  name: line, title: line, email: line, phone: line, city: line,
  summary: str(LIMITS.summary),
  experiences: z.array(z.object({ role: line, company: line, period: line, bullets: str(LIMITS.bullets) })).max(LIMITS.experiences),
  education: z.array(z.object({ degree: line, school: line, period: line })).max(LIMITS.education),
  skills: str(LIMITS.skills),
  languages: str(LIMITS.languages).optional(),
  certifications: str(LIMITS.certifications).optional(),
  extras: z.array(z.object({ title: line, text: str(LIMITS.extra) })).max(LIMITS.extras).optional(),
});

export const docName = z.string().transform(clean).pipe(z.string().trim().min(1).max(LIMITS.docName));

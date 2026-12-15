/* Candidatures : types, règles de validation, tri, filtres, rappels et statistiques.
   Tout est pur : le serveur, l'écran et le tableau de bord utilisent les mêmes fonctions. */
import { z } from 'zod';

export const STATUSES = ['todo', 'sent', 'interview', 'offer', 'rejected'] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<Status, string> = { todo: 'À préparer', sent: 'Envoyée', interview: 'Entretien', offer: 'Offre reçue', rejected: 'Refusée' };

export const MAX_APPLICATIONS = 500;
export const LIMITS = { company: 100, role: 120, url: 500, offerText: 8000, name: 100, email: 150, phone: 40, notes: 4000 } as const;
/* Délai proposé avant une relance, en jours. */
export const FOLLOW_UP_DAYS = 7;

export type AppDoc = {
  id: string; cvId: string | null; letterId: string | null; company: string; role: string; status: Status;
  offerUrl: string; offerText: string; contactName: string; contactEmail: string; contactPhone: string; notes: string;
  appliedOn: string | null; followUpOn: string | null; interviewAt: string | null; archived: boolean; createdAt: string; updatedAt: string;
};
export type EventKind = 'created' | 'status' | 'followup' | 'archived' | 'restored';
export type AppEvent = { id: string; applicationId: string; kind: EventKind; fromStatus: Status | null; toStatus: Status | null; at: string };

const day = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v))]);
const moment = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/).transform((v) => v.replace('T', ' ')).refine((v) => !Number.isNaN(Date.parse(`${v.replace(' ', 'T')}:00Z`)))]);
const url = z.string().trim().max(LIMITS.url).refine((v) => v === '' || /^https?:\/\/[^\s]+$/i.test(v), 'Adresse invalide');
const email = z.string().trim().max(LIMITS.email).refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Adresse e-mail invalide');

/* Ce qu'une personne peut saisir. Les chaînes vides valent « non renseigné ». */
export const applicationInput = z.object({
  company: z.string().trim().min(1).max(LIMITS.company),
  role: z.string().trim().min(1).max(LIMITS.role),
  status: z.enum(STATUSES),
  cvId: z.uuid().nullable(), letterId: z.uuid().nullable(),
  offerUrl: url, offerText: z.string().trim().max(LIMITS.offerText),
  contactName: z.string().trim().max(LIMITS.name), contactEmail: email, contactPhone: z.string().trim().max(LIMITS.phone),
  notes: z.string().trim().max(LIMITS.notes),
  appliedOn: day, followUpOn: day, interviewAt: moment,
});
export type ApplicationInput = z.input<typeof applicationInput>;
export const emptyInput = (status: Status = 'todo'): ApplicationInput => ({
  company: '', role: '', status, cvId: null, letterId: null, offerUrl: '', offerText: '', contactName: '', contactEmail: '', contactPhone: '', notes: '', appliedOn: '', followUpOn: '', interviewAt: '',
});
export const inputOf = (a: AppDoc): ApplicationInput => ({
  company: a.company, role: a.role, status: a.status, cvId: a.cvId, letterId: a.letterId, offerUrl: a.offerUrl, offerText: a.offerText,
  contactName: a.contactName, contactEmail: a.contactEmail, contactPhone: a.contactPhone, notes: a.notes,
  appliedOn: a.appliedOn ?? '', followUpOn: a.followUpOn ?? '', interviewAt: a.interviewAt ? a.interviewAt.replace(' ', 'T') : '',
});

/* ---- Dates : calendrier et heure de Paris, indépendants du fuseau du serveur. ---- */
const PARIS = 'Europe/Paris';
export function parisNow(now = new Date()): { day: string; time: string } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: PARIS, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const addDays = (isoDay: string, n: number) => new Date(Date.parse(`${isoDay}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const dayLabel = (isoDay: string) => { const [y, m, d] = isoDay.split('-').map(Number) as [number, number, number]; return `${d} ${MONTHS[m - 1]}${y === new Date().getUTCFullYear() ? '' : ` ${y}`}`; };
export const momentLabel = (value: string) => {
  const [date, time] = value.split(' ') as [string, string];
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]}, ${time.replace(':', ' h ').replace(/ h 00$/, ' h')}`;
};

/* ---- Recherche, filtres, tri. ---- */
export type Sort = 'recent' | 'company' | 'followup' | 'interview';
export const SORTS: [Sort, string][] = [['recent', 'Modifiées récemment'], ['company', 'Entreprise (A → Z)'], ['followup', 'Relance la plus proche'], ['interview', 'Entretien le plus proche']];
export type Filters = { query: string; status: Status | 'all'; cvId: string | 'all'; due: boolean; archived: boolean };
export const noFilters: Filters = { query: '', status: 'all', cvId: 'all', due: false, archived: false };

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function filterApps(list: AppDoc[], f: Filters, today: string): AppDoc[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean);
  return list.filter((a) => {
    if (a.archived !== f.archived) return false;
    if (f.status !== 'all' && a.status !== f.status) return false;
    if (f.cvId !== 'all' && a.cvId !== f.cvId) return false;
    if (f.due && !(a.followUpOn && a.followUpOn <= today && !closed(a))) return false;
    if (!words.length) return true;
    const hay = fold([a.company, a.role, a.contactName, a.contactEmail, a.notes, a.offerText].join(' '));
    return words.every((w) => hay.includes(w));
  });
}

/* Les dates absentes passent après les autres. */
const byDate = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1);
export function sortApps(list: AppDoc[], sort: Sort): AppDoc[] {
  const copy = [...list];
  if (sort === 'company') return copy.sort((a, b) => a.company.localeCompare(b.company, 'fr', { sensitivity: 'base' }) || a.role.localeCompare(b.role, 'fr'));
  if (sort === 'followup') return copy.sort((a, b) => byDate(closed(a) ? null : a.followUpOn, closed(b) ? null : b.followUpOn) || b.updatedAt.localeCompare(a.updatedAt));
  if (sort === 'interview') return copy.sort((a, b) => byDate(a.interviewAt, b.interviewAt) || b.updatedAt.localeCompare(a.updatedAt));
  return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/* Une offre reçue ou un refus ferment le suivi : plus de relance. */
export const closed = (a: Pick<AppDoc, 'status'>) => a.status === 'offer' || a.status === 'rejected';

/* ---- Rappels : relances échues ou proches, entretiens des sept prochains jours. ---- */
export type Reminder = { app: AppDoc; kind: 'followup' | 'interview'; on: string; late: boolean; today: boolean };
export function reminders(list: AppDoc[], now = new Date(), horizonDays = 7): Reminder[] {
  const { day: today, time } = parisNow(now);
  const limit = addDays(today, horizonDays);
  const out: Reminder[] = [];
  for (const app of list) {
    if (app.archived) continue;
    if (app.followUpOn && !closed(app) && app.followUpOn <= limit) out.push({ app, kind: 'followup', on: app.followUpOn, late: app.followUpOn < today, today: app.followUpOn === today });
    if (app.interviewAt && app.status === 'interview') {
      const [d, t] = app.interviewAt.split(' ') as [string, string];
      if (d <= limit && (d > today || (d === today && t >= time))) out.push({ app, kind: 'interview', on: app.interviewAt, late: false, today: d === today });
    }
  }
  return out.sort((a, b) => a.on.localeCompare(b.on));
}

/* ---- Statistiques : issues des candidatures et de leur historique, jamais d'exemples. ---- */
export type Stats = {
  active: number; archived: number; byStatus: Record<Status, number>;
  /* Candidatures ayant atteint chaque étape un jour (même si elles ont avancé ou été refusées depuis). */
  reached: { sent: number; interview: number; offer: number };
  /* Taux de réponse : part des candidatures envoyées qui ont reçu une réponse du recruteur (entretien, offre ou refus).
     Taux de conversion en entretien : part des envoyées qui ont mené à un entretien ou à une offre. Deux mesures distinctes. */
  responseRate: number | null; interviewRate: number | null; dueFollowUps: number; upcomingInterviews: number; next: AppDoc | null;
};
export function statsOf(list: AppDoc[], events: Pick<AppEvent, 'applicationId' | 'toStatus'>[], now = new Date()): Stats {
  const { day: today, time } = parisNow(now);
  const active = list.filter((a) => !a.archived);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, active.filter((a) => a.status === s).length])) as Record<Status, number>;
  const ever = (s: Status) => {
    const ids = new Set(events.filter((e) => e.toStatus === s).map((e) => e.applicationId));
    for (const a of list) if (a.status === s) ids.add(a.id);
    return ids;
  };
  /* Avoir un entretien ou une offre suppose l'envoi. */
  const interview = ever('interview'), offer = ever('offer');
  const refused = ever('rejected');
  const sent = new Set([...ever('sent'), ...interview, ...offer, ...refused]);
  const interviewed = new Set([...interview, ...offer]);
  const answered = new Set([...interviewed, ...refused]);
  const rate = (n: number) => (sent.size ? Math.round((n / sent.size) * 100) : null);
  const upcoming = active.filter((a) => a.status === 'interview' && a.interviewAt && a.interviewAt >= `${today} ${time}`).sort((a, b) => a.interviewAt!.localeCompare(b.interviewAt!));
  return {
    active: active.length, archived: list.length - active.length, byStatus,
    reached: { sent: sent.size, interview: interviewed.size, offer: offer.size },
    responseRate: rate(answered.size), interviewRate: rate(interviewed.size),
    dueFollowUps: active.filter((a) => a.followUpOn && a.followUpOn <= today && !closed(a)).length,
    upcomingInterviews: upcoming.length, next: upcoming[0] ?? null,
  };
}

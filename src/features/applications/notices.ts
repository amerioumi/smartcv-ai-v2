/* Quels rappels envoyer par e-mail, à l'instant donné. Pur : testé sans base ni boîte aux lettres. */
import { addDays, closed, dayLabel, momentLabel, parisNow, type AppDoc } from './model';

export type NoticeKind = 'followup' | 'interview_eve' | 'interview_hour' | 'interview_today';
export type Notice = { kind: NoticeKind; /* distingue deux échéances successives de la même candidature */ key: string; app: AppDoc };
export type Prefs = { followUp: boolean; interview: boolean };

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/* `daily` : un seul passage par jour (hébergement gratuit). Le rappel « moins d'une heure avant » est alors remplacé par « entretien aujourd'hui », envoyé le matin. */
export function dueNotices(apps: AppDoc[], prefs: Prefs, now = new Date(), daily = false): Notice[] {
  const { day, time } = parisNow(now);
  const out: Notice[] = [];
  for (const app of apps) {
    if (app.archived) continue;
    if (prefs.followUp && app.followUpOn && !closed(app) && app.followUpOn <= day) out.push({ kind: 'followup', key: app.followUpOn, app });
    if (prefs.interview && app.status === 'interview' && app.interviewAt) {
      const [date, at] = app.interviewAt.split(' ') as [string, string];
      if (date === addDays(day, 1)) out.push({ kind: 'interview_eve', key: app.interviewAt, app });
      if (!daily && date === day && minutes(at) >= minutes(time) && minutes(at) - minutes(time) <= 60) out.push({ kind: 'interview_hour', key: app.interviewAt, app });
      if (daily && date === day && minutes(at) >= minutes(time)) out.push({ kind: 'interview_today', key: app.interviewAt, app });
    }
  }
  return out;
}

/* Le contenu ne reprend ni les notes, ni le recruteur, ni l'offre : seulement ce qu'il faut pour agir. */
export function noticeText(notice: Notice): { subject: string; lines: string[] } {
  const { app } = notice;
  const what = `${app.company} — ${app.role}`;
  if (notice.kind === 'followup') return { subject: `Relance à faire : ${app.company}`, lines: [`Il est temps de relancer votre candidature : ${what}.`, `Relance prévue le ${dayLabel(notice.key)}.`] };
  if (notice.kind === 'interview_eve') return { subject: `Entretien demain : ${app.company}`, lines: [`Vous avez un entretien demain : ${what}.`, `${momentLabel(notice.key)}.`] };
  if (notice.kind === 'interview_today') return { subject: `Entretien aujourd’hui : ${app.company}`, lines: [`Vous avez un entretien aujourd’hui : ${what}.`, `${momentLabel(notice.key)}.`] };
  return { subject: `Entretien dans moins d’une heure : ${app.company}`, lines: [`Votre entretien approche : ${what}.`, `${momentLabel(notice.key)}.`] };
}

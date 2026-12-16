/* Lance une analyse et l'ajoute à l'historique. Pour un CV créé ici, c'est le PDF réellement produit qui
   est relu, avec les mêmes règles que pour un fichier envoyé. */
import { buildReport, cvParts } from '@/features/ats/report';
import { OFFER_MAX, saveAnalysis } from '@/features/ats/store';
import { CvError, getCv } from '@/features/cv/store';
import { parseCv } from '@/features/import/parse';
import { FILE } from '@/features/import/types';
import { allow } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import { extract, ExtractError, EXTRACT_ERRORS } from '@/server/extract';
import { PdfBusy, renderPdf } from '@/server/pdf';
import { fileFrom, refuse, sameOrigin } from '@/server/upload';
import { logError } from '@/server/log';

/* Durée maximale sur l'hébergement serverless : lecture d'un fichier, ou génération puis lecture du PDF d'un CV. */
export const maxDuration = 120;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return refuse(403, 'Demande refusée.');
  const session = await getSession();
  if (!session) return refuse(401, 'Votre session a expiré. Reconnectez-vous.');
  const userId = session.user.id;
  if (!(await allow('analysis', userId, 15, 60_000))) return refuse(429, 'Trop d’analyses. Patientez une minute.');
  try {
    if (request.headers.get('content-type')?.startsWith('multipart/')) {
      const upload = await fileFrom(request, FILE.maxBytes);
      if (upload === 'TOO_BIG') return refuse(...EXTRACT_ERRORS.TOO_BIG);
      if (!upload) return refuse(400, 'Aucun fichier reçu.');
      const offer = String(upload.form.get('offer') ?? '').slice(0, OFFER_MAX);
      const file = await extract(Buffer.from(await upload.file.arrayBuffer()));
      const { cv, headings } = parseCv(file.lines, file.margins);
      const result = { ...buildReport({ file, cv, headings }, offer), parts: cvParts(cv) };
      return Response.json({ ok: true, data: await saveAnalysis(userId, { cvId: null, label: upload.file.name, offer, result }) });
    }
    const body = (await request.json().catch(() => null)) as { cvId?: unknown; offer?: unknown } | null;
    const doc = await getCv(userId, body?.cvId);
    const offer = typeof body?.offer === 'string' ? body.offer.slice(0, OFFER_MAX) : '';
    const file = await extract(await renderPdf(`/impression/cv/${doc.id}`, request.headers.get('cookie') ?? ''));
    /* Les titres sont ceux que la lecture du PDF retrouve ; le contenu est celui qui a été saisi. */
    const { headings } = parseCv(file.lines);
    const result = { ...buildReport({ file, cv: doc.content, headings, own: { model: doc.model, photo: Boolean(doc.photo?.shown) } }, offer), parts: cvParts(doc.content) };
    return Response.json({ ok: true, data: await saveAnalysis(userId, { cvId: doc.id, label: doc.name, offer, result }) });
  } catch (error) {
    if (error instanceof ExtractError) return refuse(...EXTRACT_ERRORS[error.code]);
    if (error instanceof CvError) return refuse(404, 'CV introuvable.');
    if (error instanceof PdfBusy) return refuse(503, 'Trop de documents en cours de préparation. Réessayez dans un instant.');
    logError('Analyse', error);
    return refuse(500, 'L’analyse a échoué. Réessayez dans un instant.');
  }
}

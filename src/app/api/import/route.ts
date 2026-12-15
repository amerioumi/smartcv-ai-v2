/* Lit un CV envoyé et propose ses champs. Rien n'est enregistré : la personne vérifie d'abord, et le
   fichier n'est jamais conservé. */
import { buildReport } from '@/features/ats/report';
import { parseCv } from '@/features/import/parse';
import { FILE } from '@/features/import/types';
import { allow } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import { extract, ExtractError, EXTRACT_ERRORS } from '@/server/extract';
import { fileFrom, refuse, sameOrigin } from '@/server/upload';
import { logError } from '@/server/log';

/* Durée maximale de la fonction sur l'hébergement serverless (Vercel). */
export const maxDuration = 120;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return refuse(403, 'Demande refusée.');
  const session = await getSession();
  if (!session) return refuse(401, 'Votre session a expiré. Reconnectez-vous.');
  if (!(await allow('import', session.user.id, 10, 60_000))) return refuse(429, 'Trop d’imports. Patientez une minute.');
  const upload = await fileFrom(request, FILE.maxBytes);
  if (upload === 'TOO_BIG') return refuse(...EXTRACT_ERRORS.TOO_BIG);
  if (!upload) return refuse(400, 'Aucun fichier reçu.');
  try {
    const file = await extract(Buffer.from(await upload.file.arrayBuffer()), { ocr: true, photo: true });
    const parsed = parseCv(file.lines, file.margins);
    const report = buildReport({ file, cv: parsed.cv, headings: parsed.headings });
    const warnings = [
      ...(file.ocr ? ['Document numérisé : le texte a été reconnu sur cet appareil à partir de l’image. Relisez chaque champ, des erreurs sont probables.'] : []),
      ...(file.truncated ? ['Seules les trois premières pages ont été reconnues.'] : []),
      ...parsed.warnings,
    ];
    return Response.json({ ok: true, data: { name: upload.file.name, kind: file.kind, cv: parsed.cv, unplaced: parsed.unplaced, warnings, report, photo: file.photo ?? null } });
  } catch (error) {
    if (error instanceof ExtractError) return refuse(...EXTRACT_ERRORS[error.code]);
    logError('Import', error);
    return refuse(500, 'L’import a échoué. Réessayez dans un instant.');
  }
}

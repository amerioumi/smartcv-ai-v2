import { exportableLetter } from '@/features/letters/export';
import { attachment } from '@/server/download';
import { PdfBusy, renderPdf } from '@/server/pdf';
import { logError } from '@/server/log';

/* Durée maximale de la fonction sur l'hébergement serverless (Vercel). */
export const maxDuration = 60;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await exportableLetter((await params).id);
  if (doc instanceof Response) return doc;
  try {
    const pdf = await renderPdf(`/impression/lettre/${doc.id}`, request.headers.get('cookie') ?? '');
    return attachment(pdf, `Lettre — ${doc.company}`, 'pdf', 'application/pdf');
  } catch (error) {
    if (error instanceof PdfBusy) return new Response('Trop d’exports en cours. Réessayez dans un instant.', { status: 503 });
    logError('Export PDF', error);
    return new Response('Le PDF n’a pas pu être produit. Réessayez.', { status: 500 });
  }
}

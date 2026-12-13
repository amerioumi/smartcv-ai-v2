import { exportable } from '@/features/cv/export';
import { attachment } from '@/server/download';
import { PdfBusy, renderPdf } from '@/server/pdf';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await exportable((await params).id);
  if (doc instanceof Response) return doc;
  try {
    const pdf = await renderPdf(`/impression/cv/${doc.id}`, request.headers.get('cookie') ?? '');
    return attachment(pdf, doc.name, 'pdf', 'application/pdf');
  } catch (error) {
    if (error instanceof PdfBusy) return new Response('Trop d’exports en cours. Réessayez dans un instant.', { status: 503 });
    console.error('Export PDF :', error instanceof Error ? error.message : error);
    return new Response('Le PDF n’a pas pu être produit. Réessayez.', { status: 500 });
  }
}

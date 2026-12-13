import { exportable } from '@/features/cv/export';
import { cvToDocx } from '@/server/docx';
import { attachment } from '@/server/download';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await exportable((await params).id);
  if (doc instanceof Response) return doc;
  return attachment(await cvToDocx(doc.content, doc.accent, doc.name), doc.name, 'docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

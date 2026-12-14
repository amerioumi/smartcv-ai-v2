import { exportableLetter } from '@/features/letters/export';
import { letterToDocx } from '@/server/docx';
import { attachment } from '@/server/download';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await exportableLetter((await params).id);
  if (doc instanceof Response) return doc;
  const name = `Lettre — ${doc.company}`;
  return attachment(await letterToDocx(doc.body, name), name, 'docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

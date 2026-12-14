import { exportable } from '@/features/cv/export';
import { PHOTO_SHAPES } from '@/features/cv/photo';
import { getPhotoImage } from '@/features/cv/store';
import { getSession } from '@/server/auth/session';
import { cvToDocx } from '@/server/docx';
import { attachment } from '@/server/download';
import { shaped } from '@/server/photo';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await exportable((await params).id);
  if (doc instanceof Response) return doc;
  let photo;
  if (doc.photo?.shown) {
    const image = await getPhotoImage((await getSession())!.user.id, doc.id);
    photo = { ...(await shaped(image, PHOTO_SHAPES[doc.model])), model: doc.model };
  }
  return attachment(await cvToDocx(doc.content, doc.accent, doc.name, photo), doc.name, 'docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

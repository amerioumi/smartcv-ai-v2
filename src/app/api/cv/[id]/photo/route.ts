/* La photo d'un CV : lecture, envoi, recadrage, masquage et suppression. Tout passe par la session, et
   le magasin n'agit que sur les CV du compte connecté. */
import { PHOTO } from '@/features/cv/photo';
import { CvError, getPhotoImage, removePhoto, setPhoto, updatePhoto } from '@/features/cv/store';
import { allow } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import { PhotoError } from '@/server/photo';

type Context = { params: Promise<{ id: string }> };

const reply = (status: number, error: string) => Response.json({ ok: false, error }, { status });

const PHOTO_ERRORS: Record<PhotoError['code'], [number, string]> = {
  TOO_BIG: [413, 'Image trop lourde : 8 Mo au maximum.'],
  FORMAT: [415, 'Format non accepté. Choisissez une image JPEG, PNG ou WebP.'],
  TOO_SMALL: [422, `Image trop petite : ${PHOTO.minSide} pixels de côté au minimum.`],
  UNREADABLE: [422, 'Cette image est illisible ou trop grande.'],
};

/* Une autre page ne doit pas pouvoir écrire avec la session du visiteur. */
function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get('host');
}

async function handle(request: Request, { params }: Context, write: boolean, work: (userId: string, id: string) => Promise<Response>) {
  if (write && !sameOrigin(request)) return reply(403, 'Demande refusée.');
  const session = await getSession();
  if (!session) return reply(401, 'Votre session a expiré. Reconnectez-vous.');
  if (write && !(await allow('photo', session.user.id, 30, 60_000))) return reply(429, 'Trop de modifications de photo. Patientez une minute.');
  try {
    return await work(session.user.id, (await params).id);
  } catch (error) {
    if (error instanceof PhotoError) return reply(...PHOTO_ERRORS[error.code]);
    if (error instanceof CvError) return error.code === 'INVALID' ? reply(400, 'Cadrage non reconnu.') : reply(404, 'Photo ou CV introuvable.');
    console.error('Photo :', error instanceof Error ? error.message : error);
    return reply(500, 'L’opération a échoué. Réessayez dans un instant.');
  }
}

export const GET = (request: Request, context: Context) => handle(request, context, false, async (userId, id) => {
  const image = await getPhotoImage(userId, id, new URL(request.url).searchParams.has('source'));
  /* Rien ne reste sur le disque de l'appareil après une suppression ou une déconnexion. */
  return new Response(new Uint8Array(image), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'content-disposition': 'inline' } });
});

export const POST = (request: Request, context: Context) => handle(request, context, true, async (userId, id) => {
  /* Le poids est vérifié avant de lire l'envoi. */
  const length = Number(request.headers.get('content-length'));
  if (!length || length > PHOTO.maxBytes + 100_000) throw new PhotoError('TOO_BIG');
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return reply(400, 'Aucun fichier reçu.');
  const number = (key: string) => Number(form!.get(key) ?? Number.NaN);
  const data = await setPhoto(userId, id, Buffer.from(await file.arrayBuffer()), { cx: number('cx'), cy: number('cy'), zoom: number('zoom') });
  return Response.json({ ok: true, data });
});

export const PATCH = (request: Request, context: Context) => handle(request, context, true, async (userId, id) => {
  const body = (await request.json().catch(() => null)) as { crop?: unknown; shown?: unknown } | null;
  return Response.json({ ok: true, data: await updatePhoto(userId, id, { crop: body?.crop, shown: body?.shown }) });
});

export const DELETE = (request: Request, context: Context) => handle(request, context, true, async (userId, id) => {
  await removePhoto(userId, id);
  return Response.json({ ok: true, data: null });
});

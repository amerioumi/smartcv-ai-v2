/* Contrôles communs aux envois de fichiers : même origine, session, poids annoncé. */
import 'server-only';

/* Une autre page ne doit pas pouvoir écrire avec la session du visiteur. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get('host');
}

export const refuse = (status: number, error: string) => Response.json({ ok: false, error }, { status });

/* Le poids est vérifié avant de lire l'envoi. */
export async function fileFrom(request: Request, max: number): Promise<{ file: File; form: FormData } | 'TOO_BIG' | null> {
  const length = Number(request.headers.get('content-length'));
  if (!length || length > max + 100_000) return 'TOO_BIG';
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!form || !(file instanceof File)) return null;
  return file.size > max ? 'TOO_BIG' : { file, form };
}

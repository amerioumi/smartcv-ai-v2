import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAccount } from '@/features/account/data';
import { CreatorScreen } from '@/features/cv/CreatorScreen';
import { ACCENTS, toAccent, toModel } from '@/features/cv/model';
import { listCvs } from '@/features/cv/store';
import { getProvider } from '@/server/ai/provider';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Créateur de CV' };

/* ?cv= ouvre un CV, sinon le plus récent. ?modele= et ?accent= viennent de la bibliothèque ;
   seules les valeurs connues sont acceptées. */
export default async function Page({ searchParams }: { searchParams: Promise<{ cv?: string; modele?: string; accent?: string; nouveau?: string }> }) {
  const session = await requireUser('/createur');
  const { cv, modele, accent, nouveau } = await searchParams;
  const [docs, account] = await Promise.all([listCvs(session.user.id), getAccount(session.user.id)]);
  const doc = cv ? docs.find((d) => d.id === cv) : docs[0];
  /* CV inexistant ou d'un autre compte : retour à ses documents. */
  if (cv && !doc) redirect('/documents');
  const model = toModel(modele);
  const choice = model ? { model, accent: toAccent(accent) ?? ACCENTS[0][0] } : undefined;
  return <CreatorScreen doc={doc ?? null} choice={choice} fresh={nouveau !== undefined} exportFormat={account.exportFormat} simulated={getProvider().id === 'mock'} />;
}

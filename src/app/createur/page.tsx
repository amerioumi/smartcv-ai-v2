import type { Metadata } from 'next';
import { CreatorScreen } from '@/features/cv/CreatorScreen';
import { ACCENTS, TEMPLATES, VARIANTS, type Template, type Variant } from '@/features/cv/model';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Créateur de CV' };

/* ?modele= et ?accent= viennent de la bibliothèque ; seules les valeurs connues sont acceptées. */
export default async function Page({ searchParams }: { searchParams: Promise<{ modele?: string; accent?: string }> }) {
  await requireUser('/createur');
  const { modele, accent } = await searchParams;
  const template = TEMPLATES.find((t) => t === modele) ?? 'colonne';
  const variant: Variant | undefined = VARIANTS.find((v) => v === modele);
  const color = ACCENTS.find(([c]) => c === accent)?.[0] ?? ACCENTS[0][0];
  return <CreatorScreen initialTemplate={template as Template} initialVariant={variant} initialAccent={color} />;
}

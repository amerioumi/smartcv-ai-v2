'use client';

import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { CvFit } from '@/features/cv/CvPaper';
import { ACCENTS, type Cv, type Template, type Variant } from '@/features/cv/model';
import { demoCv } from '@/features/demo/data';
import { IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';

type Style = 'sobre' | 'moderne';
type Model = { id: Template | Variant; name: string; style: Style; text: string; template: Template; variant?: Variant };

const MODELS: Model[] = [
  { id: 'colonne', name: 'Colonne', style: 'sobre', text: 'Une colonne, lecture directe', template: 'colonne' },
  { id: 'classique', name: 'Classique', style: 'sobre', text: 'Serif, ton institutionnel', template: 'classique' },
  { id: 'lateral', name: 'Latéral', style: 'moderne', text: 'Bandeau latéral coloré', template: 'lateral' },
  { id: 'bandeau', name: 'Bandeau', style: 'moderne', text: 'En-tête en couleur', template: 'colonne', variant: 'bandeau' },
  { id: 'filet', name: 'Filet', style: 'moderne', text: 'Liseré vertical discret', template: 'colonne', variant: 'filet' },
  { id: 'compact', name: 'Compact', style: 'sobre', text: 'Pour les parcours denses', template: 'colonne', variant: 'compact' },
];
const FILTERS = [['all', 'Tous'], ['sobre', 'Sobres'], ['moderne', 'Modernes']] as const;

export function TemplatesScreen({ own, photo }: { own?: Cv; photo?: string }) {
  const [filter, setFilter] = useState<'all' | Style>('all');
  const [color, setColor] = useState<string>(ACCENTS[1][0]);
  const [preview, setPreview] = useState<Model | null>(null);
  const use = (m: Model) => `/createur?modele=${m.id}&accent=${encodeURIComponent(color)}`;
  const paper = (m: Model) => <CvFit cv={own ?? demoCv} photo={photo} template={m.template} variant={m.variant} accent={color} />;

  return (
    <AppShell page="modeles">
      <AppHeader title="Bibliothèque de modèles" sub="Sobres à l’impression, lisibles par les logiciels">
        <Link className="btn btn-ghost btn-sm" href="/documents#import"><IconSpan name="upload" />Importer un CV</Link>
      </AppHeader>
      <div className="glass wrapline rise" style={{ padding: '10px 16px', borderRadius: 999, justifyContent: 'space-between', marginBottom: 'var(--gap)' }}>
        <div className="seg" role="group" aria-label="Style">
          {FILTERS.map(([id, label]) => (<button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>))}
        </div>
        <div className="swatches" role="group" aria-label="Couleur des modèles">
          {ACCENTS.map(([value, label]) => (
            <button key={value} type="button" className="swatch" style={{ '--c': value } as CSSProperties} aria-label={label} title={label} aria-pressed={value === color} onClick={() => setColor(value)} />
          ))}
        </div>
      </div>
      <div className="gallery">
        {MODELS.filter((m) => filter === 'all' || m.style === filter).map((m, i) => (
          <article key={m.id} className="tpl glass spot rise" style={{ '--d': `${i * 0.05}s` } as CSSProperties}>
            {paper(m)}
            <footer><span>{m.name}<span className="muted small" style={{ display: 'block', fontWeight: 400 }}>{m.text}</span></span></footer>
            <div className="wrapline mt">
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => setPreview(m)}>Aperçu</button>
              <Link className="btn btn-primary btn-sm" href={use(m)}>Utiliser</Link>
            </div>
          </article>
        ))}
      </div>
      {preview && (
        <Modal title={`Modèle ${preview.name}`} onClose={() => setPreview(null)}>
          {paper(preview)}
          <div className="wrapline mt"><Link className="btn btn-primary" href={use(preview)}>Utiliser ce modèle</Link></div>
        </Modal>
      )}
    </AppShell>
  );
}

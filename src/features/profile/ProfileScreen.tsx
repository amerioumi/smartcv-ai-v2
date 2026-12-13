'use client';

import Link from 'next/link';
import { useCallback, useState, useSyncExternalStore, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { useApp } from '@/ui/AppProvider';
import { Icon, type IconName } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';
import { Toggle } from '@/ui/Toggle';

const TABS = [
  ['profil', 'user', 'Profil'], ['preferences', 'wand', 'Préférences'], ['notifications', 'bell', 'Notifications'],
  ['securite', 'check', 'Sécurité'], ['confidentialite', 'layers', 'Confidentialité'], ['abonnement', 'file', 'Abonnement'],
] as const satisfies readonly (readonly [string, IconName, string])[];
type Tab = (typeof TABS)[number][0];

/* L'onglet ouvert vit dans l'adresse (#securite), pour pouvoir y mener par un lien. */
const readTab = (): Tab => TABS.find(([id]) => id === location.hash.slice(1))?.[0] ?? 'profil';
const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

function Card({ title, delay, children }: { title: string; delay?: string; children: ReactNode }) {
  return (
    <section className="tile glass rise" style={delay ? ({ '--d': delay } as CSSProperties) : undefined}>
      <div className="card-head"><h3>{title}</h3></div>
      {children}
    </section>
  );
}

function SaveForm({ children }: { children: ReactNode }) {
  const { toast } = useApp();
  const save = (e: FormEvent) => { e.preventDefault(); toast('Modifications enregistrées (simulation).'); };
  return <form className="form" onSubmit={save}>{children}</form>;
}

function Field({ label, value, type }: { label: string; value: string; type?: string }) {
  return <label className="field">{label}<input type={type} defaultValue={value} /></label>;
}

function Profile() {
  const { toast } = useApp();
  return (
    <Card title="Identité">
      <div className="row-between" style={{ justifyContent: 'flex-start', marginBottom: 16 }}>
        <span className="avatar">CD</span>
        <div>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => toast('Import de photo simulé.')}>Changer la photo</button>
          <p className="small muted mt">La photo n’apparaît sur le CV que si vous le demandez.</p>
        </div>
      </div>
      <SaveForm>
        <div className="pair"><Field label="Prénom" value="Camille" /><Field label="Nom" value="Durand" /></div>
        <div className="pair"><Field label="Adresse e-mail" type="email" value="camille.durand@example.com" /><Field label="Téléphone" value="06 00 00 00 00" /></div>
        <div className="pair"><Field label="Poste visé" value="Designer produit senior" /><Field label="Ville" value="Lyon" /></div>
        <button className="btn btn-primary">Enregistrer</button>
      </SaveForm>
    </Card>
  );
}

function Preferences() {
  const { theme, opaque, setTheme, setOpaque } = useApp();
  return (
    <>
      <Card title="Apparence">
        <Toggle title="Mode clair" text="Verre givré sur décor de jour." checked={theme === 'light'} onChange={(on) => setTheme(on ? 'light' : 'dark')} />
        <Toggle title="Réduire la transparence" text="Panneaux opaques, plus faciles à lire." checked={opaque} onChange={setOpaque} />
      </Card>
      {/* L'interface est en français au lancement : pas encore de choix de langue. */}
      <Card title="Documents" delay=".06s">
        <SaveForm>
          <label className="field">Format d’export<select><option>PDF (A4)</option><option>Word</option></select></label>
          <button className="btn btn-primary">Enregistrer</button>
        </SaveForm>
      </Card>
    </>
  );
}

function Notifications() {
  return (
    <Card title="Me prévenir">
      <Toggle title="Rappels d’entretien" text="La veille et une heure avant." defaultChecked />
      <Toggle title="Relances à faire" text="Quand une candidature reste sans réponse depuis 10 jours." defaultChecked />
      <Toggle title="Conseils hebdomadaires" text="Un e-mail le lundi." />
      <Toggle title="Nouveautés du produit" text="Occasionnellement." />
    </Card>
  );
}

function Security() {
  const { toast } = useApp();
  const [phone, setPhone] = useState(true);
  return (
    <>
      <Card title="Mot de passe">
        <SaveForm>
          <label className="field">Mot de passe actuel<input type="password" autoComplete="off" /></label>
          <div className="pair">
            <label className="field">Nouveau<input type="password" autoComplete="off" /></label>
            <label className="field">Confirmation<input type="password" autoComplete="off" /></label>
          </div>
          <button className="btn btn-primary">Mettre à jour</button>
        </SaveForm>
      </Card>
      <Card title="Protection" delay=".06s"><Toggle title="Double authentification" text="Un code à chaque nouvelle connexion." /></Card>
      <Card title="Appareils connectés" delay=".12s">
        <ul className="list">
          <li className="row">
            <span className="tile-ico"><Icon name="home" /></span><span className="grow"><b>Ordinateur — Lyon</b><span>Session actuelle</span></span>
            <span className="chip good"><Icon name="check" />Actif</span>
          </li>
          {phone && (
            <li className="row">
              <span className="tile-ico"><Icon name="user" /></span><span className="grow"><b>Téléphone — Lyon</b><span>Hier à 19 h 12</span></span>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setPhone(false); toast('Appareil déconnecté.'); }}>Déconnecter</button>
            </li>
          )}
        </ul>
      </Card>
    </>
  );
}

function Privacy() {
  const { toast } = useApp();
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const close = () => { setDeleting(false); setConfirmation(''); };
  const remove = (e: FormEvent) => { e.preventDefault(); close(); toast('Simulation : aucun compte n’a été supprimé.'); };
  return (
    <>
      <Card title="Vos données">
        <div className="wrapline mt">
          <button className="btn btn-ghost" type="button" onClick={() => toast('Export simulé : vous recevriez une archive de vos documents.')}><Icon name="down" />Exporter mes données</button>
        </div>
      </Card>
      <Card title="Zone sensible" delay=".06s">
        <p className="muted small">La suppression du compte efface tous vos CV, lettres et candidatures.</p>
        <div className="mt"><button className="btn btn-ghost" type="button" onClick={() => setDeleting(true)}>Supprimer mon compte</button></div>
      </Card>
      {deleting && (
        <Modal title="Supprimer le compte ?" onClose={close}>
          <p className="muted">Action définitive. Tapez <b>SUPPRIMER</b> pour confirmer.</p>
          <form className="form mt" onSubmit={remove}>
            <label className="field">Confirmation<input autoComplete="off" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
            <button className="btn btn-primary" disabled={confirmation !== 'SUPPRIMER'}>Supprimer définitivement</button>
          </form>
        </Modal>
      )}
    </>
  );
}

function Subscription() {
  return (
    <>
      <Card title="Plan actuel">
        <div className="row-between">
          <div><h2>Découverte</h2><p className="muted small">0 € · 1 CV, 3 modèles, 1 analyse ATS par mois</p></div>
          <Link className="btn btn-primary" href="/tarifs">Voir les offres</Link>
        </div>
      </Card>
      <Card title="Utilisation ce mois-ci" delay=".06s"><p className="small">Analyses ATS : 1 sur 1</p><div className="progress mt"><i style={{ width: '100%' }} /></div></Card>
      <Card title="Factures" delay=".12s"><p className="muted small">Aucune facture pour le moment.</p></Card>
    </>
  );
}

const PANELS: Record<Tab, () => ReactNode> = { profil: Profile, preferences: Preferences, notifications: Notifications, securite: Security, confidentialite: Privacy, abonnement: Subscription };

export function ProfileScreen() {
  const tab = useSyncExternalStore(subscribe, readTab, () => 'profil' as Tab);
  const open = useCallback((id: Tab) => {
    history.replaceState(null, '', `#${id}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, []);
  const Panel = PANELS[tab];

  return (
    <AppShell page="profil">
      <AppHeader title="Profil et paramètres" sub="Compte d’exemple fictif">
        <Link className="btn btn-ghost btn-sm" href="/connexion">Se déconnecter</Link>
      </AppHeader>
      <div className="bento profile-grid">
        <nav className="glass tabs-v c3 self-start rise" role="tablist" aria-label="Sections">
          {TABS.map(([id, icon, label]) => (
            <button key={id} type="button" role="tab" aria-selected={id === tab} onClick={() => open(id)}><Icon name={icon} />{label}</button>
          ))}
        </nav>
        <div className="stack-v c9"><Panel /></div>
      </div>
    </AppShell>
  );
}

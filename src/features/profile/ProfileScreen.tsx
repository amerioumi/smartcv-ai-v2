'use client';

import { reloadTo } from '@/lib/navigate';
import { clearAllDrafts } from '@/features/cv/draft';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { deleteAccount, savePreferences, saveProfile, setAiConsent } from '@/features/account/actions';
import type { Account } from '@/features/account/data';
import { TASK_LABELS, type AiTask } from '@/features/ai/types';
import type { UsageSummary } from '@/server/ai/service';
import { authRequest } from '@/features/auth/request';
import { useApp } from '@/ui/AppProvider';
import { Icon, type IconName } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';
import { Toggle } from '@/ui/Toggle';
import { Card, ErrorLine } from './parts';
import { Security, type Device } from './Security';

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

type Props = { account: Account; email: string; twoFactor: boolean; sessions: Device[]; usage: UsageSummary };

function Field({ label, name, value, type, readOnly }: { label: string; name?: string; value: string; type?: string; readOnly?: boolean }) {
  return <label className="field">{label}<input name={name} type={type} defaultValue={value} readOnly={readOnly} /></label>;
}

function Identity({ account, email }: Props) {
  const { toast } = useApp();
  const router = useRouter();
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<'firstName' | 'lastName' | 'phone' | 'jobTitle' | 'city', string>;
    const result = await saveProfile(data);
    if (!result.ok) return setError(result.error);
    setError('');
    router.refresh();
    toast('Modifications enregistrées.');
  }
  const initials = `${account.firstName.charAt(0)}${account.lastName.charAt(0)}`.toUpperCase();
  return (
    <Card title="Identité">
      <div className="row-between" style={{ justifyContent: 'flex-start', marginBottom: 16 }}>
        <span className="avatar">{initials}</span>
        <p className="small muted">La photo est facultative : ajoutez-la CV par CV, dans le créateur.</p>
      </div>
      <form className="form" method="post" noValidate onSubmit={submit}>
        <div className="pair"><Field label="Prénom" name="firstName" value={account.firstName} /><Field label="Nom" name="lastName" value={account.lastName} /></div>
        <div className="pair"><Field label="Adresse e-mail" type="email" value={email} readOnly /><Field label="Téléphone" name="phone" value={account.phone} /></div>
        <div className="pair"><Field label="Poste visé" name="jobTitle" value={account.jobTitle} /><Field label="Ville" name="city" value={account.city} /></div>
        {error && <ErrorLine text={error} />}
        <button className="btn btn-primary">Enregistrer</button>
      </form>
    </Card>
  );
}

function Preferences({ account }: Props) {
  const { theme, opaque, setTheme, setOpaque, toast } = useApp();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = await savePreferences({ exportFormat: new FormData(e.currentTarget).get('exportFormat') as 'pdf' | 'docx' });
    toast(result.ok ? 'Modifications enregistrées.' : result.error);
  }
  return (
    <>
      <Card title="Apparence">
        <Toggle title="Mode clair" text="Verre givré sur décor de jour." checked={theme === 'light'} onChange={(on) => setTheme(on ? 'light' : 'dark')} />
        <Toggle title="Réduire la transparence" text="Panneaux opaques, plus faciles à lire." checked={opaque} onChange={setOpaque} />
      </Card>
      {/* L'interface est en français au lancement : pas encore de choix de langue. */}
      <Card title="Documents" delay=".06s">
        <form className="form" method="post" onSubmit={submit}>
          <label className="field">Format d’export<select name="exportFormat" defaultValue={account.exportFormat}><option value="pdf">PDF (A4)</option><option value="docx">Word</option></select></label>
          <button className="btn btn-primary">Enregistrer</button>
        </form>
      </Card>
    </>
  );
}

const NOTIFICATIONS = [
  ['notifyInterview', 'Rappels d’entretien', 'Un e-mail la veille et un autre une heure avant.'],
  ['notifyFollowUp', 'Relances à faire', 'Un e-mail le jour de la relance prévue dans une candidature.'],
  ['notifyTips', 'Conseils hebdomadaires', 'Un e-mail le lundi.'],
  ['notifyNews', 'Nouveautés du produit', 'Occasionnellement.'],
] as const;

function Notifications({ account }: Props) {
  const { toast } = useApp();
  const router = useRouter();
  const change = async (key: (typeof NOTIFICATIONS)[number][0], on: boolean) => {
    const result = await savePreferences({ [key]: on });
    toast(result.ok ? 'Préférence enregistrée.' : result.error);
    router.refresh();
  };
  return (
    <Card title="Me prévenir">
      <p className="muted small">Les rappels d’entretien et de relance ne partent que si vous les cochez, à l’adresse de votre compte, sans vos notes ni les coordonnées des recruteurs ; chaque message contient un lien pour se désabonner. Les conseils et les nouveautés ne sont pas encore envoyés.</p>
      {NOTIFICATIONS.map(([key, title, text]) => (<Toggle key={key} title={title} text={text} defaultChecked={account[key]} onChange={(on) => change(key, on)} />))}
    </Card>
  );
}

/* Montants en millionièmes de dollar. */
const dollars = (micro: number) => `${(micro / 1_000_000).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} $`;

function Usage({ usage }: { usage: UsageSummary }) {
  return (
    <Card title="Consommation de l’assistant" delay=".02s">
      <p className="muted small">{usage.simulated ? 'Assistant en simulation : rien n’est envoyé à un prestataire et rien n’est facturé.' : 'Coûts estimés à partir des tarifs publics du modèle.'}</p>
      <p className="small mt" data-usage="">Aujourd’hui : {usage.calls} demande(s) sur {usage.maxCalls}, {dollars(usage.day)} sur {dollars(usage.maxDay)}. Ce mois-ci : {dollars(usage.month)} sur {dollars(usage.maxMonth)}.</p>
      {!usage.simulated && (
        <p className="small mt" data-trial="">Plafond d’essai de l’assistant, tous comptes depuis le début : {dollars(usage.trial.cost)} sur {dollars(usage.trial.cap)}, il reste {dollars(Math.max(0, usage.trial.cap - usage.trial.cost))}. Il ne se remet pas à zéro au redémarrage.</p>
      )}
      {usage.tasks.length > 0 && (
        <ul className="list mt" aria-label="Détail du mois par fonction">
          {usage.tasks.map((t) => (
            <li key={t.task} className="small row-between"><span>{TASK_LABELS[t.task as AiTask] ?? t.task} · {t.requests}</span><span className="muted">{(t.input + t.output).toLocaleString('fr-FR')} tokens · {dollars(t.cost)}</span></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Privacy({ account, usage }: Props) {
  const { toast } = useApp();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => { setDeleting(false); setConfirmation(''); setError(''); };

  const consent = async (on: boolean) => {
    const result = await setAiConsent(on);
    toast(result.ok ? (on ? 'Accord enregistré.' : 'Accord retiré.') : result.error);
    router.refresh();
  };
  async function remove(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const result = await deleteAccount(String(new FormData(e.currentTarget).get('password')), confirmation);
    if (!result.ok) {
      setBusy(false);
      return setError(result.error);
    }
    clearAllDrafts();
    reloadTo('/');
  }
  return (
    <>
      <Card title="Assistant IA">
        <Toggle title="Autoriser l’envoi de mes textes à l’assistant IA" text="Désactivé par défaut. Votre nom et vos coordonnées ne sont jamais transmis. Retirer l’accord efface les réponses gardées." defaultChecked={account.aiConsent} onChange={consent} />
      </Card>
      <Usage usage={usage} />
      <Card title="Vos données" delay=".04s">
        <p className="muted small">Un fichier avec votre compte, votre profil, vos documents, vos accords, vos sessions et le journal de sécurité. Voir la <Link className="link" href="/confidentialite">politique de confidentialité</Link>.</p>
        <div className="wrapline mt"><a className="btn btn-ghost" href="/api/compte/export" download><Icon name="down" />Exporter mes données</a></div>
      </Card>
      <Card title="Zone sensible" delay=".08s">
        <p className="muted small">La suppression du compte efface votre profil, vos réglages et vos accès. Elle est immédiate et définitive.</p>
        <div className="mt"><button className="btn btn-ghost" type="button" onClick={() => setDeleting(true)}>Supprimer mon compte</button></div>
      </Card>
      {deleting && (
        <Modal title="Supprimer le compte ?" onClose={close}>
          <p className="muted">Action définitive. Tapez <b>SUPPRIMER</b> et votre mot de passe pour confirmer.</p>
          <form className="form mt" method="post" onSubmit={remove}>
            <label className="field">Confirmation<input autoComplete="off" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
            <label className="field">Mot de passe<input name="password" type="password" autoComplete="current-password" /></label>
            <ErrorLine text={error} />
            <button className="btn btn-primary" disabled={busy || confirmation !== 'SUPPRIMER'}>Supprimer définitivement</button>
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
          <div><h2>Découverte</h2><p className="muted small">0 € · aucun paiement n’est proposé à ce stade</p></div>
          <Link className="btn btn-primary" href="/tarifs">Voir les offres</Link>
        </div>
      </Card>
      <Card title="Factures" delay=".06s"><p className="muted small">Aucune facture pour le moment.</p></Card>
    </>
  );
}

const PANELS: Record<Tab, (props: Props) => ReactNode> = {
  profil: Identity, preferences: Preferences, notifications: Notifications,
  securite: ({ email, twoFactor, sessions }) => <Security email={email} twoFactor={twoFactor} sessions={sessions} />,
  confidentialite: Privacy, abonnement: Subscription,
};

export function ProfileScreen(props: Props) {
  const { toast } = useApp();
  const tab = useSyncExternalStore(subscribe, readTab, () => 'profil' as Tab);
  const open = useCallback((id: Tab) => {
    history.replaceState(null, '', `#${id}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, []);
  const signOut = async () => {
    const reply = await authRequest('/sign-out');
    if (!reply.ok) return toast(reply.error);
    clearAllDrafts();
    reloadTo('/connexion');
  };
  const Panel = PANELS[tab];

  return (
    <AppShell page="profil">
      <AppHeader title="Profil et paramètres" sub={props.email}>
        <button className="btn btn-ghost btn-sm" type="button" onClick={signOut}>Se déconnecter</button>
      </AppHeader>
      <div className="bento profile-grid">
        <nav className="glass tabs-v c3 self-start rise" role="tablist" aria-label="Sections">
          {TABS.map(([id, icon, label]) => (
            <button key={id} type="button" role="tab" aria-selected={id === tab} onClick={() => open(id)}><Icon name={icon} />{label}</button>
          ))}
        </nav>
        <div className="stack-v c9"><Panel {...props} /></div>
      </div>
    </AppShell>
  );
}

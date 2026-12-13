'use client';

/* Onglet Sécurité : mot de passe, adresse, double authentification et appareils connectés. */
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  changePassword, confirmEmailChange, confirmTwoFactorEnabled, disableTwoFactor, renewBackupCodes,
  requestEmailChange, revokeOtherSessions, revokeSession, startTwoFactor, type Enrollment,
} from '@/features/account/actions';
import { deviceName, isMobile } from '@/features/account/device';
import { CodeInput, readCode } from '@/features/auth/CodeInput';
import { authRequest } from '@/features/auth/request';
import { isCode } from '@/features/auth/validation';
import { useApp } from '@/ui/AppProvider';
import { Icon } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { Toggle } from '@/ui/Toggle';
import { Card, ErrorLine } from './parts';

export type Device = { id: string; userAgent: string; updatedAt: string; current: boolean };

const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

function Password() {
  const { toast } = useApp();
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    const form = e.currentTarget;
    const { current = '', next = '', confirmation = '' } = values(e);
    if (next !== confirmation) return setError('Les deux saisies diffèrent.');
    setBusy(true);
    const result = await changePassword(current, next);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setError('');
    form.reset();
    router.refresh();
    toast('Mot de passe mis à jour. Les autres appareils sont déconnectés.');
  }
  return (
    <Card title="Mot de passe">
      <form className="form" method="post" onSubmit={submit}>
        <label className="field">Mot de passe actuel<input name="current" type="password" autoComplete="current-password" /></label>
        <div className="pair">
          <label className="field">Nouveau<input name="next" type="password" autoComplete="new-password" /></label>
          <label className="field">Confirmation<input name="confirmation" type="password" autoComplete="new-password" /></label>
        </div>
        <ErrorLine text={error} />
        <button className="btn btn-primary" disabled={busy}>Mettre à jour</button>
      </form>
    </Card>
  );
}

function Email({ email }: { email: string }) {
  const { toast } = useApp();
  const router = useRouter();
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');

  async function ask(e: FormEvent<HTMLFormElement>) {
    const { newEmail = '', password = '' } = values(e);
    const result = await requestEmailChange(newEmail, password);
    if (!result.ok) return setError(result.error);
    setError('');
    setPending(newEmail.trim().toLowerCase());
  }
  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = readCode(e.currentTarget);
    if (!isCode(code)) return setError('Saisissez les 6 chiffres.');
    const result = await confirmEmailChange(pending, code);
    if (!result.ok) return setError(result.error);
    setError('');
    setPending('');
    router.refresh();
    toast('Adresse e-mail modifiée.');
  }
  return (
    <Card title="Adresse e-mail" delay=".04s">
      <p className="muted small">Adresse actuelle : <b>{email}</b></p>
      {pending ? (
        <form key="code" className="form mt" method="post" noValidate onSubmit={confirm}>
          <p className="small">Saisissez le code envoyé à <b>{pending}</b>.</p>
          <CodeInput />
          <ErrorLine text={error} />
          <div className="wrapline"><button className="btn btn-primary">Confirmer</button><button className="btn btn-ghost" type="button" onClick={() => { setPending(''); setError(''); }}>Annuler</button></div>
        </form>
      ) : (
        <form key="ask" className="form mt" method="post" noValidate onSubmit={ask}>
          <div className="pair">
            <label className="field">Nouvelle adresse<input name="newEmail" type="email" autoComplete="off" /></label>
            <label className="field">Mot de passe<input name="password" type="password" autoComplete="current-password" /></label>
          </div>
          <ErrorLine text={error} />
          <button className="btn btn-ghost">Changer d’adresse</button>
        </form>
      )}
    </Card>
  );
}

const BackupCodes = ({ codes }: { codes: string[] }) => (
  <>
    <p className="muted small">Conservez ces codes de secours hors de cet appareil. Chacun ne sert qu’une fois, et ils ne seront plus affichés.</p>
    <ul className="well codes mt">{codes.map((c) => (<li key={c}>{c}</li>))}</ul>
  </>
);

type Step = { kind: 'password'; action: 'enable' | 'disable' | 'codes' } | { kind: 'scan'; data: Enrollment } | { kind: 'codes'; codes: string[] };

function TwoFactor({ enabled }: { enabled: boolean }) {
  const { toast } = useApp();
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const open = (action: 'enable' | 'disable' | 'codes') => { setError(''); setStep({ kind: 'password', action }); };
  const close = () => { setStep(null); router.refresh(); };

  async function password(e: FormEvent<HTMLFormElement>) {
    const { password: value = '' } = values(e);
    if (step?.kind !== 'password') return;
    setBusy(true);
    if (step.action === 'enable') {
      const result = await startTwoFactor(value);
      if (result.ok) setStep({ kind: 'scan', data: result.data });
      setError(result.ok ? '' : result.error);
    } else if (step.action === 'disable') {
      const result = await disableTwoFactor(value);
      if (result.ok) { close(); toast('Double authentification désactivée.'); }
      setError(result.ok ? '' : result.error);
    } else {
      const result = await renewBackupCodes(value);
      if (result.ok) setStep({ kind: 'codes', codes: result.data });
      setError(result.ok ? '' : result.error);
    }
    setBusy(false);
  }

  async function verify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = readCode(e.currentTarget);
    if (step?.kind !== 'scan') return;
    if (!isCode(code)) return setError('Saisissez les 6 chiffres.');
    setBusy(true);
    const reply = await authRequest('/two-factor/verify-totp', { code });
    setBusy(false);
    if (!reply.ok) return setError(reply.error);
    await confirmTwoFactorEnabled();
    setError('');
    setStep({ kind: 'codes', codes: step.data.backupCodes });
  }

  return (
    <Card title="Protection" delay=".08s">
      <Toggle title="Double authentification" text="Un code de votre application d’authentification à chaque connexion." checked={enabled} onChange={(on) => open(on ? 'enable' : 'disable')} />
      {enabled && <button className="btn btn-ghost btn-sm mt" type="button" onClick={() => open('codes')}>Nouveaux codes de secours</button>}
      {step && (
        <Modal title={step.kind === 'scan' ? 'Associez votre application' : step.kind === 'codes' ? 'Vos codes de secours' : 'Confirmez avec votre mot de passe'} onClose={close}>
          {step.kind === 'password' && (
            <form key="password" className="form" method="post" noValidate onSubmit={password}>
              <label className="field">Mot de passe<input name="password" type="password" autoComplete="current-password" autoFocus /></label>
              <ErrorLine text={error} />
              <button className="btn btn-primary" disabled={busy}>Continuer</button>
            </form>
          )}
          {step.kind === 'scan' && (
            <form key="scan" className="form" method="post" noValidate onSubmit={verify}>
              <p className="muted small">Scannez ce code avec une application d’authentification, ou saisissez la clé à la main.</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- image générée en mémoire, rien à optimiser */}
              <img className="qr" src={step.data.qr} alt="Code QR d’association" width={200} height={200} />
              <p className="well secret" data-secret="">{step.data.secret}</p>
              <p className="small">Saisissez le code affiché par l’application :</p>
              <CodeInput />
              <ErrorLine text={error} />
              <button className="btn btn-primary" disabled={busy}>Activer</button>
            </form>
          )}
          {step.kind === 'codes' && (
            <>
              <BackupCodes codes={step.codes} />
              <div className="wrapline mt"><button className="btn btn-primary" type="button" onClick={close}>J’ai noté mes codes</button></div>
            </>
          )}
        </Modal>
      )}
    </Card>
  );
}

function Devices({ sessions }: { sessions: Device[] }) {
  const { toast } = useApp();
  const router = useRouter();
  const after = async (result: { ok: boolean; error?: string }, message: string) => {
    toast(result.ok ? message : (result.error ?? 'Échec.'));
    router.refresh();
  };
  return (
    <Card title="Appareils connectés" delay=".12s">
      <ul className="list">
        {sessions.map((s) => (
          <li key={s.id} className="row">
            <span className="tile-ico"><Icon name={isMobile(s.userAgent) ? 'user' : 'home'} /></span>
            <span className="grow">
              <b>{deviceName(s.userAgent)}</b>
              <span suppressHydrationWarning>{s.current ? 'Session actuelle' : `Actif le ${new Date(s.updatedAt).toLocaleDateString('fr-FR')}`}</span>
            </span>
            {s.current
              ? <span className="chip good"><Icon name="check" />Actif</span>
              : <button className="btn btn-ghost btn-sm" type="button" onClick={async () => after(await revokeSession(s.id), 'Appareil déconnecté.')}>Déconnecter</button>}
          </li>
        ))}
      </ul>
      {sessions.length > 1 && <button className="btn btn-ghost btn-sm mt" type="button" onClick={async () => after(await revokeOtherSessions(), 'Autres appareils déconnectés.')}>Déconnecter tous les autres</button>}
    </Card>
  );
}

export function Security({ email, twoFactor, sessions }: { email: string; twoFactor: boolean; sessions: Device[] }) {
  return (<><Password /><Email email={email} /><TwoFactor enabled={twoFactor} /><Devices sessions={sessions} /></>);
}

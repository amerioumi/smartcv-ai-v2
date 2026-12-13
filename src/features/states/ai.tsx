'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { EmptyState } from './EmptyState';

/* Accord demandé avant le premier envoi d'un document à un prestataire d'IA (branché en phase 5). */
export function AiConsentModal({ onAccept, onClose }: { onAccept: () => void; onClose: () => void }) {
  const [agreed, setAgreed] = useState(false);
  return (
    <Modal title="Utiliser l’assistant IA ?" onClose={onClose}>
      <p className="muted">Pour proposer une reformulation, le texte concerné de votre CV et l’annonce collée sont envoyés à un prestataire d’intelligence artificielle.</p>
      <ul className="consent mt">
        <li><Icon name="check" />Envoi limité au texte nécessaire à la demande.</li>
        <li><Icon name="check" />Aucune modification sans votre validation.</li>
        <li><Icon name="check" />Accord révocable à tout moment dans votre profil.</li>
      </ul>
      <label className="check-line mt"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>J’ai lu la <Link href="/confidentialite">politique de confidentialité</Link> et j’accepte cet envoi.</span></label>
      <div className="wrapline mt">
        <button className="btn btn-primary" type="button" disabled={!agreed} onClick={onAccept}>Accepter</button>
        <button className="btn btn-ghost" type="button" onClick={onClose}>Plus tard</button>
      </div>
    </Modal>
  );
}

export function AiFailure({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState icon="alert" title="L’assistant n’a pas répondu" text="Votre texte est conservé et cette demande n’a pas été décomptée.">
      <button className="btn btn-primary btn-sm" type="button" onClick={onRetry}>Réessayer</button>
    </EmptyState>
  );
}

export function AiQuota() {
  return (
    <EmptyState icon="wand" title="Quota du mois atteint" text="Vos documents restent modifiables. Les suggestions reviennent le mois prochain.">
      <Link className="btn btn-primary btn-sm" href="/tarifs">Voir les offres</Link>
    </EmptyState>
  );
}

export function AiLoading() {
  return (
    <div className="state" role="status"><div className="spinner" aria-hidden="true" /><p className="muted small">L’assistant rédige une proposition…</p></div>
  );
}

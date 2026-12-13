'use client';

/* Enregistrement automatique d'un CV, avec une copie de secours dans le navigateur tant que le serveur
   n'a pas confirmé. Un seul envoi à la fois ; le numéro de version empêche d'écraser une écriture plus récente. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadCv, saveCv } from './actions';
import { clearDraft, readDraft, writeDraft, type Editable } from './draft';
import type { CvDoc } from './store';

export type SaveState = 'saved' | 'pending' | 'saving' | 'offline' | 'conflict' | 'error';

const DELAY = 1200;
const RETRY = 5000;
const editable = (d: CvDoc): Editable => ({ content: d.content, model: d.model, accent: d.accent });

export function useAutosave(doc: CvDoc) {
  const [value, setValue] = useState<Editable>(() => editable(doc));
  const [state, setState] = useState<SaveState>('saved');
  const [message, setMessage] = useState('');
  const [recovered, setRecovered] = useState<Editable | null>(null);
  const latest = useRef(value);
  const saved = useRef(JSON.stringify(value));
  const version = useRef(doc.version);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const blocked = useRef(false);
  const retry = useRef<() => void>(() => {});

  const dirty = useCallback(() => JSON.stringify(latest.current) !== saved.current, []);

  /* Envoie ce qui reste à envoyer, après les envois déjà en route ; dit si tout est enregistré. */
  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    const send = async (): Promise<boolean> => {
      while (dirty()) {
        if (blocked.current) return false;
        const sending = latest.current;
        setState('saving');
        try {
          const reply = await saveCv({ id: doc.id, version: version.current, ...sending });
          if (!reply.ok) {
            blocked.current = true;
            setMessage(reply.error);
            setState(reply.code === 'CONFLICT' ? 'conflict' : 'error');
            return false;
          }
          version.current = reply.data.version;
          saved.current = JSON.stringify(sending);
        } catch {
          setState('offline');
          timer.current = setTimeout(() => retry.current(), RETRY);
          return false;
        }
      }
      if (blocked.current) return false;
      clearDraft(doc.id);
      setState('saved');
      return true;
    };
    queue.current = queue.current.then(send, send);
    return queue.current;
  }, [doc.id, dirty]);

  useEffect(() => { retry.current = () => void flush(); }, [flush]);

  const change = useCallback((next: Editable) => {
    latest.current = next;
    setValue(next);
    writeDraft(doc.id, next, version.current);
    /* Après un refus (valeur trop longue…), une nouvelle saisie relance l'envoi ; pas après un conflit. */
    setState((s) => {
      if (s === 'conflict') return s;
      blocked.current = false;
      return 'pending';
    });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), DELAY);
  }, [doc.id, flush]);

  /* Une copie restée dans le navigateur (onglet fermé, réseau coupé) est proposée, jamais appliquée seule. */
  useEffect(() => {
    const draft = readDraft(doc.id);
    if (!draft) return;
    if (JSON.stringify(draft) === saved.current) clearDraft(doc.id);
    else setRecovered(draft);
  }, [doc.id]);

  useEffect(() => {
    const leaving = (event: BeforeUnloadEvent) => { if (dirty()) { void flush(); event.preventDefault(); } };
    const hidden = () => { if (document.visibilityState === 'hidden' && dirty()) void flush(); };
    window.addEventListener('beforeunload', leaving);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('beforeunload', leaving);
      document.removeEventListener('visibilitychange', hidden);
      /* On quitte l'écran : ce qui attend part tout de suite. */
      if (dirty()) void flush();
    };
  }, [flush, dirty]);

  /* Remplace le contenu affiché par celui du serveur (conflit, restauration d'une version). */
  const adopt = useCallback((fresh: CvDoc) => {
    clearTimeout(timer.current);
    latest.current = editable(fresh);
    saved.current = JSON.stringify(latest.current);
    version.current = fresh.version;
    blocked.current = false;
    clearDraft(fresh.id);
    setValue(latest.current);
    setState('saved');
  }, []);

  const resolve = useCallback(async (keepMine: boolean) => {
    const reply = await loadCv(doc.id);
    if (!reply.ok) { setMessage(reply.error); setState('error'); return; }
    if (!keepMine) return adopt(reply.data);
    version.current = reply.data.version;
    saved.current = JSON.stringify(editable(reply.data));
    blocked.current = false;
    setState('pending');
    void flush();
  }, [doc.id, adopt, flush]);

  const recover = useCallback((accept: boolean) => {
    if (accept && recovered) change(recovered); else clearDraft(doc.id);
    setRecovered(null);
  }, [recovered, change, doc.id]);

  return { value, change, state, message, flush, adopt, resolve, recovered, recover };
}

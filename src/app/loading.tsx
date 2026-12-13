import { Env } from '@/ui/shells';

export default function Loading() {
  return (
    <>
      <Env />
      <div className="loading-screen" role="status"><div className="glass state"><b>Chargement…</b><div className="spinner" aria-hidden="true" /></div></div>
    </>
  );
}

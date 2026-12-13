import { getPool } from '@/server/db/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await getPool().query('select 1');
    return Response.json({ status: 'ok', database: 'ok' });
  } catch {
    /* Aucun détail technique dans la réponse publique. */
    return Response.json({ status: 'degraded', database: 'unavailable' }, { status: 503 });
  }
}

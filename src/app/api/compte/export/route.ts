import { exportData } from '@/features/account/data';
import { audit } from '@/server/audit';
import { getAuth } from '@/server/auth/auth';

export async function GET(request: Request) {
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session) return new Response('Non autorisé', { status: 401 });
  await audit(session.user.id, 'data_exported');
  return new Response(JSON.stringify(await exportData(session.user.id), null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': 'attachment; filename="smartcv-mes-donnees.json"',
      'cache-control': 'no-store',
    },
  });
}

/* Durée des exports PDF et Word (compte de recette, build de production, sans IA). Usage : node scripts/exports.mjs [url] [n] */
try { process.loadEnvFile(); } catch {}
import pg from 'pg';
const base = process.argv[2] ?? 'http://127.0.0.1:3000', n = Number(process.argv[3] ?? 5);
const r = await fetch(base + '/api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json', origin: new URL(process.env.APP_URL).origin }, body: JSON.stringify({ email: 'recette@smartcv.local', password: 'Recette-SmartCV-2026!' }) });
const cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const db = new pg.Client({ connectionString: process.env.DATABASE_ADMIN_URL }); await db.connect();
const uid = (await db.query('select id from "user" where email=$1', ['recette@smartcv.local'])).rows[0].id;
await db.query('begin'); await db.query("select set_config('app.user_id', $1, true)", [uid]);
const id = (await db.query('select id from cv order by updated_at desc limit 1')).rows[0]?.id; await db.query('commit'); await db.end();
if (!id) throw new Error('aucun CV de recette : npm run recette:prepare');
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
for (const kind of ['pdf', 'word']) {
  const ts = []; let size = 0, status = 0;
  for (let i = 0; i < n; i++) { const t = performance.now(); const x = await fetch(`${base}/api/cv/${id}/${kind}`, { headers: { cookie, origin: new URL(process.env.APP_URL).origin } }); const b = await x.arrayBuffer(); ts.push(performance.now() - t); size = b.byteLength; status = x.status; }
  console.log(kind.padEnd(5), `statut ${status}  ${(size / 1024).toFixed(0)} Ko  1re ${ts[0].toFixed(0)} ms  médiane ${q(ts, .5).toFixed(0)} ms  max ${Math.max(...ts).toFixed(0)} ms`);
}
const par = performance.now(); const res = await Promise.all(Array.from({ length: 6 }, () => fetch(`${base}/api/cv/${id}/pdf`, { headers: { cookie, origin: new URL(process.env.APP_URL).origin } }).then((x) => x.status)));
console.log('6 PDF simultanés d’un même compte :', res.join(','), `${(performance.now() - par).toFixed(0)} ms (le plafond par compte en refuse l’excédent)`);

/* Test de charge local : N utilisateurs virtuels parcourent les écrans pendant D secondes. Aucun appel IA.
   Usage : node scripts/load.mjs [url] [utilisateurs] [secondes] ; cookies : .local/auth/camille.json (compte de test). */
import { readFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://127.0.0.1:3200';
const users = Number(process.argv[3] ?? 10), seconds = Number(process.argv[4] ?? 20);
const state = JSON.parse(readFileSync('.local/auth/camille.json', 'utf8'));
const cookie = state.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
const pub = ['/', '/tarifs', '/connexion'];
const priv = ['/tableau-de-bord', '/documents', '/candidatures', '/createur', '/modeles', '/profil'];
const times = new Map(); let errors = 0, total = 0, limited = 0;
const end = Date.now() + seconds * 1000;
async function hit(path, auth) {
  const t = performance.now();
  try {
    const r = await fetch(base + path, { headers: auth ? { cookie } : {}, redirect: 'manual' });
    await r.arrayBuffer();
    const ms = performance.now() - t;
    if (r.status === 429) limited++;
    else if (r.status >= 500 || (auth && r.status >= 300)) { errors++; console.log('erreur', path, r.status); }
    (times.get(path) ?? times.set(path, []).get(path)).push(ms); total++;
  } catch (e) { errors++; console.log('erreur', path, e.message); }
}
async function user(i) {
  let k = i;
  while (Date.now() < end) { const auth = Math.random() > 0.3; const list = auth ? priv : pub; await hit(list[Math.floor(Math.random() * list.length)], auth); }
}
const q = (a, p) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
await Promise.all(Array.from({ length: users }, (_, i) => user(i)));
console.log(`\n${users} utilisateurs, ${seconds} s : ${total} requêtes (${(total / seconds).toFixed(1)}/s), ${errors} erreurs, ${limited} limitées (429)`);
for (const [p, a] of [...times].sort()) console.log(p.padEnd(18), `n=${String(a.length).padStart(4)}  p50=${q(a, .5).toFixed(0).padStart(5)} ms  p95=${q(a, .95).toFixed(0).padStart(5)} ms  max=${Math.max(...a).toFixed(0)} ms`);

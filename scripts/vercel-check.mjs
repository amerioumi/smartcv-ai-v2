/* Contrôle d'un déploiement (Vercel ou autre), sans aucun appel d'IA et sans rien modifier.
   Usage : node scripts/vercel-check.mjs https://mon-projet.vercel.app
   Pour tester aussi la connexion, le PDF et le Word, fournir un compte DÉJÀ créé et vérifié :
     CHECK_EMAIL=… CHECK_PASSWORD=… [CHECK_INVITE=… non utilisé ici] node scripts/vercel-check.mjs <url> */
const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base)) { console.error('Usage : node scripts/vercel-check.mjs https://mon-projet.vercel.app'); process.exit(1); }
const origin = new URL(base).origin;
let failed = 0;
const check = (ok, label, detail = '') => { console.log(`${ok ? '✔' : '✘'} ${label}${detail ? ` — ${detail}` : ''}`); if (!ok) failed++; };
const time = async (fn) => { const t = performance.now(); const r = await fn(); return [r, Math.round(performance.now() - t)]; };

const [health, ms] = await time(() => fetch(`${base}/api/health`));
const body = await health.json().catch(() => ({}));
check(health.status === 200 && body.database === 'ok', 'Base de données joignable (/api/health)', `${ms} ms (la première requête réveille Neon)`);

const home = await fetch(base);
check(home.ok, 'Page d’accueil', String(home.status));
const hsts = home.headers.get('strict-transport-security');
check(Boolean(hsts), 'HSTS', hsts ?? 'absent');
check(Boolean(home.headers.get('content-security-policy')), 'Politique de sécurité de contenu');
check(home.headers.get('x-frame-options') === 'DENY', 'Anti-encadrement (X-Frame-Options)');

const signup = await fetch(`${base}/api/auth/sign-up/email`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ name: 'Controle', email: `controle-${Date.now()}@example.invalid`, password: 'Controle-mot-de-passe-1', acceptTerms: true }) });
const signupBody = await signup.json().catch(() => ({}));
check(signup.status === 400 && signupBody.code === 'INVITE_INVALID', 'Inscription refusée sans code d’invitation', `${signup.status} ${signupBody.code ?? ''}`);

for (const route of ['rappels', 'purge']) {
  const cron = await fetch(`${base}/api/cron/${route}`);
  check(cron.status === 401, `Tâche planifiée « ${route} » protégée`, `${cron.status} (401 attendu ; 404 = CRON_SECRET absent)`);
}
/* Next.js renvoie parfois 200 avec la page « introuvable » quand la réponse est déjà en cours d'envoi : le contenu de la boîte, lui, ne doit jamais apparaître. */
const dev = await fetch(`${base}/dev/boite-mail`, { redirect: 'manual' });
const devText = await dev.text();
check((dev.status === 404 || dev.status >= 300 || devText.includes('Page introuvable')) && !devText.includes('Actualiser'), 'Boîte e-mail de développement inaccessible', `${dev.status}, contenu absent`);

const email = process.env.CHECK_EMAIL, password = process.env.CHECK_PASSWORD;
if (email && password) {
  const login = await fetch(`${base}/api/auth/sign-in/email`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email, password }) });
  const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const data = await login.json().catch(() => ({}));
  check(login.ok && !data.twoFactorRedirect && cookie.length > 0, 'Connexion du compte de contrôle', data.twoFactorRedirect ? 'double authentification activée : utiliser un compte sans' : String(login.status));
  if (login.ok && cookie) {
    const headers = { cookie, origin };
    const docs = await (await fetch(`${base}/documents`, { headers })).text();
    const id = /createur\?cv=([0-9a-f-]{36})/.exec(docs)?.[1] ?? /\/api\/cv\/([0-9a-f-]{36})\//.exec(docs)?.[1];
    if (!id) check(false, 'Aucun CV dans ce compte : en créer un, puis relancer');
    else {
      const [word, w] = await time(() => fetch(`${base}/api/cv/${id}/word`, { headers }));
      check(word.status === 200 && (await word.arrayBuffer()).byteLength > 5000, 'Export Word', `${w} ms`);
      const [pdf, p] = await time(() => fetch(`${base}/api/cv/${id}/pdf`, { headers }));
      const bytes = Buffer.from(await pdf.arrayBuffer());
      check(pdf.status === 200 && bytes.subarray(0, 5).toString() === '%PDF-', 'Export PDF (Chromium allégé)', `${p} ms, ${pdf.status}${pdf.status === 200 ? `, ${Math.round(bytes.length / 1024)} Ko` : ''}`);
      if (pdf.status === 200) { const [again, a] = await time(() => fetch(`${base}/api/cv/${id}/pdf`, { headers })); check(again.status === 200, 'Second export PDF', `${a} ms`); }
      /* Import et analyse ATS : ces routes chargent chacune leurs propres fichiers sur l'hébergeur (une panne de ce type est restée invisible). Le PDF exporté plus haut sert de fichier de test. */
      const send = (route, name, type) => { const form = new FormData(); form.set('file', new Blob([bytes], { type }), name); form.set('offer', 'Chef de projet digital : gestion de projet, méthode agile, SEO.'); return time(() => fetch(`${base}${route}`, { method: 'POST', headers, body: form })); };
      if (pdf.status === 200) {
        const [imp, i] = await send('/api/import', 'cv.pdf', 'application/pdf');
        const impBody = await imp.json().catch(() => null);
        check(imp.status === 200 && impBody?.ok === true, 'Import d’un PDF', `${i} ms, ${imp.status}`);
        const [ats, f] = await send('/api/analyses', 'cv.pdf', 'application/pdf');
        const atsBody = await ats.json().catch(() => null);
        check(ats.status === 200 && atsBody?.ok === true && atsBody.data?.result?.rules?.length > 0, 'Analyse ATS d’un fichier PDF', `${f} ms, ${ats.status}`);
      }
      const [own, o] = await time(() => fetch(`${base}/api/analyses`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ cvId: id, offer: '' }) }));
      const ownBody = await own.json().catch(() => null);
      check(own.status === 200 && ownBody?.ok === true, 'Analyse ATS d’un CV créé dans l’application', `${o} ms, ${own.status}`);
    }
  }
} else console.log('• Connexion, PDF et Word non testés (CHECK_EMAIL et CHECK_PASSWORD absents).');
console.log(failed ? `\n${failed} contrôle(s) en échec.` : '\nTous les contrôles sont réussis.');
process.exit(failed ? 1 : 0);

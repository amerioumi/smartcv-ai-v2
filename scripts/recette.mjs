/* Prépare la recette fonctionnelle de l'assistant, en local : un compte d'essai avec un CV fictif réaliste.
   npm run recette:prepare
   Ne fait aucun appel à l'IA. N'efface rien : si le compte existe, seul le CV d'essai manquant est recréé.
   Le compte n'a PAS donné son accord à l'assistant : la fenêtre d'accord fait partie de la recette. */
import { readFileSync } from 'node:fs';
import pg from 'pg';

process.loadEnvFile('.env');
const ORIGIN = process.env.APP_URL ?? 'http://localhost:3000';
export const EMAIL = 'recette@smartcv.local';
export const PASSWORD = 'Recette-SmartCV-2026!';
const NAME = 'Nora Fabre';
const CV_NAME = 'CV de recette — Chargée de projet digital';

/* Personne et entreprises fictives. Les fautes et les formulations faibles sont voulues : ce sont elles que l'assistant doit traiter. */
const CV = {
  name: NAME, title: 'Chargée de projet digital', email: EMAIL, phone: '06 00 00 00 03', city: 'Rennes',
  summary: "Chargée de projet digital depuis 3 ans, j'aime les projets web qui relient une marque et ses clients. Je cherche a évoluer vers un poste de responsable marketing digital.",
  experiences: [
    { role: 'Chargée de projet digital', company: 'Atelier Horizon', period: '2022 – aujourd’hui', bullets: "gestion des réseaux sociaux de l'entreprise et des newsletter\nj'ai aidé a la mise en place du nouveau site e-commerce\nsuivi des statistiques avec Google Analytics\norganisation de 3 événements clients par an" },
    { role: 'Assistante communication', company: 'Maison Terroir', period: '2019 – 2022', bullets: "Rédaction d'articles de blog et de fiches produit\nparticipation a la préparation des salons professionnels\nmise a jour du site WordPress" },
  ],
  education: [{ degree: 'Master Communication et marketing digital', school: 'Université (fictive)', period: '2017 – 2019' }],
  skills: 'WordPress, Google Analytics, Canva, Mailchimp, Excel, Notion',
  languages: 'Français (langue maternelle)\nAnglais (C1)',
};

const post = (path, data) => fetch(ORIGIN + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN }, body: JSON.stringify(data) });

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const health = await fetch(`${ORIGIN}/api/health`).catch(() => null);
  if (!health?.ok) throw new Error(`L'application ne répond pas sur ${ORIGIN} : la démarrer d'abord.`);
  let found = (await db.query('select id from "user" where email = $1', [EMAIL])).rows[0];
  if (!found) {
    const reply = await post('/api/auth/sign-up/email', { name: NAME, email: EMAIL, password: PASSWORD, acceptTerms: true });
    if (!reply.ok) throw new Error(`Création du compte refusée (${reply.status}).`);
    found = (await db.query('select id from "user" where email = $1', [EMAIL])).rows[0];
    console.log('Compte créé.');
  } else console.log('Compte déjà présent : conservé tel quel.');
  /* Un compte d'essai local n'a pas de boîte réelle : l'adresse est marquée confirmée. */
  await db.query('update "user" set email_verified = true where id = $1', [found.id]);
  await db.query('begin');
  await db.query("select set_config('app.user_id', $1, true)", [found.id]);
  const has = (await db.query('select 1 from cv where user_id = $1 and name = $2', [found.id, CV_NAME])).rowCount;
  if (!has) {
    await db.query('insert into cv (user_id, name, model, accent, content) values ($1, $2, $3, $4, $5)', [found.id, CV_NAME, 'colonne', '#1f5fd6', JSON.stringify(CV)]);
    console.log('CV d’essai ajouté.');
  } else console.log('CV d’essai déjà présent : conservé tel quel.');
  await db.query('commit');
  const offer = readFileSync('docs/recette/offre-responsable-marketing-digital.txt', 'utf8');
  console.log(`\nConnexion : ${EMAIL} / ${PASSWORD}\nOffre d'essai : docs/recette/offre-responsable-marketing-digital.txt (${offer.length} caractères)`);
} finally {
  await db.end();
}

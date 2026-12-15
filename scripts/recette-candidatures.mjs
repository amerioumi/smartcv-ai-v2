/* Prépare la recette du suivi des candidatures : des candidatures fictives, aux dates relatives à aujourd'hui
   (une relance en retard, une pour aujourd'hui, deux entretiens à venir), pour le compte d'essai.
   npm run recette:prepare  (une fois), puis  npm run recette:candidatures
   N'efface rien : si le compte a déjà des candidatures, rien n'est ajouté. Aucun appel à l'IA. */
import pg from 'pg';

process.loadEnvFile('.env');
const EMAIL = 'recette@smartcv.local';

const paris = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
/* [entreprise, poste, étape, envoyée (jours), relance (jours), entretien (jours, heure), contact, notes] */
const ROWS = [
  ['Atelier Sillage', 'Responsable marketing digital', 'todo', null, null, null, '', 'Adapter le CV avant envoi'],
  ['Maison Cobalt', 'Chef de projet digital', 'todo', null, null, null, 'Inès Moreau', 'Lettre à rédiger'],
  ['Nova Santé', 'Chargée de communication digitale', 'sent', -10, -3, null, 'Paul Lambert', 'Relance par e-mail à faire'],
  ['Orbe Mobilité', 'Responsable acquisition', 'sent', -7, 0, null, '', ''],
  ['Collectif Rivage', 'Chef de projet marketing', 'sent', -2, 5, null, 'Camille Roux', ''],
  ['Studio Lumen', 'Responsable marketing digital', 'interview', -14, null, [2, '14:00'], 'Léa Martin', 'Préparer 3 exemples chiffrés'],
  ['Phare Énergie', 'Chargée de projet digital senior', 'interview', -20, null, [9, '10:30'], 'Hugo Petit', 'Deuxième tour'],
  ['Horizon Culture', 'Responsable marketing', 'offer', -30, null, null, 'Sonia Diallo', 'Réponse attendue sous une semaine'],
  ['Banque Delta', 'Responsable communication digitale', 'rejected', -25, null, null, '', 'Profil trop junior, selon le retour'],
];

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const user = (await db.query('select id from "user" where email = $1', [EMAIL])).rows[0];
  if (!user) throw new Error('Compte de recette absent : lancez d’abord « npm run recette:prepare ».');
  await db.query('begin');
  await db.query("select set_config('app.user_id', $1, true)", [user.id]);
  if ((await db.query('select 1 from application where user_id = $1 limit 1', [user.id])).rowCount) {
    console.log('Le compte a déjà des candidatures : rien ajouté.');
  } else {
    const cv = (await db.query('select id from cv where user_id = $1 order by created_at limit 1', [user.id])).rows[0]?.id ?? null;
    for (const [company, role, status, sent, follow, meeting, contact, notes] of ROWS) {
      const applied = sent === null ? null : paris(sent);
      const interview = meeting ? `${paris(meeting[0])} ${meeting[1]}` : null;
      const { rows } = await db.query(
        'insert into application (user_id, cv_id, company, role, status, applied_on, follow_up_on, interview_at, contact_name, notes) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id',
        [user.id, cv, company, role, status, applied, follow === null ? null : paris(follow), interview, contact, notes],
      );
      const id = rows[0].id;
      await db.query("insert into application_event (user_id, application_id, kind, to_status, created_at) values ($1,$2,'created','todo', clock_timestamp())", [user.id, id]);
      const path = { todo: [], sent: ['sent'], interview: ['sent', 'interview'], offer: ['sent', 'interview', 'offer'], rejected: ['sent', 'rejected'] }[status];
      let from = 'todo';
      for (const to of path) {
        await db.query("insert into application_event (user_id, application_id, kind, from_status, to_status, created_at) values ($1,$2,'status',$3,$4, clock_timestamp())", [user.id, id, from, to]);
        from = to;
      }
    }
    console.log(`${ROWS.length} candidatures fictives ajoutées.`);
  }
  await db.query('commit');
  console.log('\nOuvrez http://localhost:3000/candidatures (compte : recette@smartcv.local).');
} finally {
  await db.end();
}

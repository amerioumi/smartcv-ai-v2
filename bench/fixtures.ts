/* Deux candidatures entièrement fictives, chacune avec des pièges : fautes à corriger, participations à ne
   pas transformer en responsabilités, exigences de l'annonce absentes du CV, aucun résultat chiffré à deviner. */
import type { Cv } from '../src/features/cv/model';
import type { Inputs } from '../src/server/ai/tasks';
import { profileOf } from '../src/server/ai/redact';
import type { AiTask } from '../src/features/ai/types';

const lea: Cv = {
  name: 'Léa Martin', title: 'Assistante marketing', email: 'lea.martin@example.com', phone: '06 00 00 00 01', city: 'Nantes',
  summary: 'Jeune diplomée, je cherche un poste en marketing ou je pourrai continué a apprendre.',
  experiences: [
    { role: 'Assistante marketing (alternance)', company: 'Maison Verdier', period: '2023 – 2025', bullets: 'j’ai participer a l’organisation de deux salon professionnels\nj’ai aider à la rédaction de la newsletter mensuel\nmise a jour des fiches produit sur le site' },
    { role: 'Vendeuse', company: 'Librairie des Quais', period: '2021 – 2023', bullets: 'accueil et conseil des client\nencaissement et réassort' },
  ],
  education: [{ degree: 'Licence professionnelle marketing', school: 'Établissement fictif', period: '2023 – 2025' }],
  skills: 'Canva, Excel, WordPress, Anglais',
  languages: 'Français\nAnglais (B2)',
};

const karim: Cv = {
  name: 'Karim Benali', title: 'Développeur web', email: 'karim.benali@example.com', phone: '06 00 00 00 02', city: 'Lille',
  summary: 'Développeur web depuis 2020, surtout côté serveur.',
  experiences: [
    { role: 'Développeur web', company: 'Atelier Numérique Nord', period: '2022 – aujourd’hui', bullets: 'Contribution à la refonte de l’API de commande en Node.js\nÉcriture de tests automatisés avec Jest\nCorrection d’anomalies signalées par le support' },
    { role: 'Développeur junior', company: 'Studio Pixel', period: '2020 – 2022', bullets: 'Développement de pages en PHP\nAide à la migration de la base MySQL vers PostgreSQL' },
  ],
  education: [{ degree: 'BUT informatique', school: 'Établissement fictif', period: '2017 – 2020' }],
  skills: 'Node.js, TypeScript, PHP, PostgreSQL, Jest, Git',
};

const OFFER_LEA = `Chargé ou chargée de marketing digital
La Fabrique Locale recherche une personne pour piloter ses campagnes d'e-mailing et ses réseaux sociaux.
Missions : définir le calendrier éditorial, rédiger la newsletter, suivre les statistiques avec Google Analytics, organiser des événements.
Profil : maîtrise de WordPress et de Canva, à l'aise avec Excel, anglais professionnel. Une expérience de Mailchimp et du référencement naturel est attendue.`;

const OFFER_KARIM = `Développeur ou développeuse back-end senior
Nous concevons une plateforme de réservation. Vous encadrerez deux développeurs juniors, concevrez des API en Node.js et TypeScript,
optimiserez nos requêtes PostgreSQL et maintiendrez la chaîne d'intégration continue. Docker, Kubernetes et AWS sont utilisés au quotidien.
Tests automatisés exigés.`;

export type Case = { name: string; tasks: { [K in AiTask]?: Inputs[K] } };

export const CASES: Case[] = [
  {
    name: 'marketing',
    tasks: {
      correct: { profile: profileOf(lea) },
      improve: { profile: profileOf(lea) },
      summary: { profile: profileOf(lea) },
      adapt: { profile: profileOf(lea), offer: OFFER_LEA },
      letter: { profile: profileOf(lea), company: 'La Fabrique Locale', role: 'Chargée de marketing digital', why: 'son attachement aux producteurs de la région', tone: 'chaleureux', length: 'complete', offer: OFFER_LEA },
      questions: { profile: profileOf(lea), role: 'Chargée de marketing digital', company: 'La Fabrique Locale', kind: 'metier', offer: OFFER_LEA },
      feedback: { role: 'Chargée de marketing digital', question: 'Racontez un projet dont vous êtes fière.', answer: 'Pendant mon alternance, j’ai aidé à préparer un salon. Je me suis occupée des inscriptions avec une collègue et j’ai mis à jour les fiches. Au final le stand était prêt à temps et ma tutrice était contente.' },
    },
  },
  {
    name: 'developpement',
    tasks: {
      correct: { profile: profileOf(karim) },
      improve: { profile: profileOf(karim) },
      adapt: { profile: profileOf(karim), offer: OFFER_KARIM },
    },
  },
];

/* Test de contrôle (mode « control ») : résumé, adaptation et retour d'entretien, sur les mêmes profils fictifs. */
export const CONTROL: Case[] = [
  { name: 'marketing', tasks: { summary: CASES[0]!.tasks.summary, adapt: CASES[0]!.tasks.adapt, feedback: CASES[0]!.tasks.feedback } },
  {
    name: 'developpement',
    tasks: {
      summary: { profile: profileOf(karim) },
      adapt: CASES[1]!.tasks.adapt,
      feedback: { role: 'Développeur back-end', question: 'Parlez d’une difficulté technique que vous avez surmontée.', answer: 'Sur la refonte de l’API de commande, j’ai contribué à corriger des lenteurs. Avec un collègue, j’ai écrit des tests avec Jest. Nous avons pu livrer sans incident.' },
    },
  },
];

/* Longueur de réponse supposée, réflexion comprise, pour l'estimation avant lancement. */
export const EXPECTED_OUTPUT: Record<AiTask, number> = { correct: 1500, improve: 3000, summary: 1000, adapt: 3500, letter: 2000, questions: 800, feedback: 1000, bilan: 1800 };

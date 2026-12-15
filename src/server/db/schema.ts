import { bigint, boolean, customType, index, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { Cv } from '../../features/cv/model';

const id = () => text('id').primaryKey();
const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const at = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
const moment = (name: string) => timestamp(name, { withTimezone: true });

/* ---- Tables d'authentification : leur forme est imposée par Better Auth. ---- */

export const user = pgTable('user', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
  twoFactorEnabled: boolean('two_factor_enabled').default(false),
});

const userId = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' });

export const session = pgTable('session', {
  id: id(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: userId(),
}, (t) => [index('session_user_idx').on(t.userId)]);

export const account = pgTable('account', {
  id: id(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: userId(),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: moment('access_token_expires_at'),
  refreshTokenExpiresAt: moment('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
}, (t) => [index('account_user_idx').on(t.userId)]);

export const verification = pgTable('verification', {
  id: id(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
}, (t) => [index('verification_identifier_idx').on(t.identifier)]);

export const twoFactor = pgTable('two_factor', {
  id: id(),
  secret: text('secret').notNull(),
  backupCodes: text('backup_codes').notNull(),
  userId: userId(),
  verified: boolean('verified').default(true),
  failedVerificationCount: integer('failed_verification_count').default(0),
  lockedUntil: moment('locked_until'),
}, (t) => [index('two_factor_secret_idx').on(t.secret), index('two_factor_user_idx').on(t.userId)]);

export const rateLimit = pgTable('rate_limit', {
  id: id(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});

/* ---- Données de l'application : protégées en plus par la sécurité par ligne (voir drizzle/). ---- */

export const profile = pgTable('profile', {
  userId: userId().primaryKey(),
  firstName: text('first_name').notNull().default(''),
  lastName: text('last_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  jobTitle: text('job_title').notNull().default(''),
  city: text('city').notNull().default(''),
  theme: text('theme').notNull().default('dark'),
  opaque: boolean('opaque').notNull().default(false),
  exportFormat: text('export_format').notNull().default('pdf'),
  /* Rappels par e-mail : désactivés tant que la personne ne les a pas demandés (consentement explicite). */
  notifyInterview: boolean('notify_interview').notNull().default(false),
  notifyFollowUp: boolean('notify_follow_up').notNull().default(false),
  notifyTips: boolean('notify_tips').notNull().default(false),
  notifyNews: boolean('notify_news').notNull().default(false),
  updatedAt: at('updated_at'),
});

/* Journal des accords : on ajoute une ligne à chaque changement, on ne réécrit jamais. */
export const consent = pgTable('consent', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  userId: userId(),
  kind: text('kind').notNull(),
  granted: boolean('granted').notNull(),
  version: text('version').notNull(),
  createdAt: at('created_at'),
}, (t) => [index('consent_user_idx').on(t.userId)]);

/* Événements de sécurité, sans contenu personnel. Conservés anonymisés après suppression du compte. */
export const auditLog = pgTable('audit_log', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  event: text('event').notNull(),
  createdAt: at('created_at'),
}, (t) => [index('audit_user_idx').on(t.userId, t.createdAt)]);

/* CV : le contenu est un document JSON validé par features/cv/validation.ts avant toute écriture. */
export const cv = pgTable('cv', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  name: text('name').notNull(),
  model: text('model').notNull(),
  accent: text('accent').notNull(),
  content: jsonb('content').$type<Cv>().notNull(),
  /* Augmente à chaque écriture : empêche un onglet en retard d'écraser une version plus récente. */
  version: integer('version').notNull().default(1),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
}, (t) => [index('cv_user_idx').on(t.userId, t.updatedAt)]);

/* La photo d'un CV, hors de son contenu : ni recopiée à chaque enregistrement, ni gardée dans les versions. */
export const cvPhoto = pgTable('cv_photo', {
  cvId: uuid('cv_id').primaryKey().references(() => cv.id, { onDelete: 'cascade' }),
  userId: userId(),
  /* Copie redressée et réduite, gardée pour recadrer ; puis le carré réellement affiché. */
  source: bytes('source').notNull(),
  image: bytes('image').notNull(),
  cx: real('cx').notNull(),
  cy: real('cy').notNull(),
  zoom: real('zoom').notNull(),
  shown: boolean('shown').notNull().default(true),
  updatedAt: at('updated_at'),
}, (t) => [index('cv_photo_user_idx').on(t.userId)]);

export const cvVersion = pgTable('cv_version', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  cvId: uuid('cv_id').notNull().references(() => cv.id, { onDelete: 'cascade' }),
  userId: userId(),
  model: text('model').notNull(),
  accent: text('accent').notNull(),
  content: jsonb('content').$type<Cv>().notNull(),
  createdAt: at('created_at'),
}, (t) => [index('cv_version_cv_idx').on(t.cvId, t.createdAt)]);

/* ---- Analyses ATS : l'historique, avec le texte lu et le résultat. ---- */
export const analysis = pgTable('analysis', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  /* Vide pour l'analyse d'un fichier ; effacée avec le CV sinon. */
  cvId: uuid('cv_id').references(() => cv.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  offer: text('offer').notNull().default(''),
  result: jsonb('result').notNull(),
  technical: integer('technical').notNull(),
  content: integer('content').notNull(),
  match: integer('match'),
  createdAt: at('created_at'),
}, (t) => [index('analysis_user_idx').on(t.userId, t.createdAt)]);

/* ---- Intelligence artificielle : consommation, plafond global, lettres et entretiens. ---- */

/* Une ligne par demande. Les montants sont en millionièmes de dollar. `result` évite de payer deux fois
   la même demande. */
export const aiUsage = pgTable('ai_usage', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  userId: userId(),
  task: text('task').notNull(),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  costMicro: bigint('cost_micro', { mode: 'number' }).notNull().default(0),
  status: text('status').notNull(),
  /* Envois faits au fournisseur, reprise comprise. */
  attempts: integer('attempts').notNull().default(0),
  inputHash: text('input_hash').notNull(),
  result: jsonb('result'),
  createdAt: at('created_at'),
}, (t) => [index('ai_usage_user_idx').on(t.userId, t.createdAt)]);

/* Dépense du mois, tous comptes confondus : aucune donnée personnelle. */
export const aiBudget = pgTable('ai_budget', {
  period: text('period').primaryKey(),
  costMicro: bigint('cost_micro', { mode: 'number' }).notNull().default(0),
  calls: integer('calls').notNull().default(0),
});

export const letter = pgTable('letter', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  cvId: uuid('cv_id').references(() => cv.id, { onDelete: 'set null' }),
  company: text('company').notNull(),
  role: text('role').notNull(),
  tone: text('tone').notNull(),
  length: text('length').notNull(),
  body: text('body').notNull(),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
}, (t) => [index('letter_user_idx').on(t.userId, t.updatedAt)]);

export const interview = pgTable('interview', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  role: text('role').notNull(),
  company: text('company').notNull().default(''),
  kind: text('kind').notNull(),
  offer: text('offer').notNull().default(''),
  /* Questions, réponses et retours. */
  turns: jsonb('turns').notNull(),
  report: jsonb('report'),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
}, (t) => [index('interview_user_idx').on(t.userId, t.createdAt)]);

/* ---- Phase 6 : suivi des candidatures. ---- */

export const application = pgTable('application', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  /* Les documents liés peuvent disparaître sans effacer la candidature. */
  cvId: uuid('cv_id').references(() => cv.id, { onDelete: 'set null' }),
  letterId: uuid('letter_id').references(() => letter.id, { onDelete: 'set null' }),
  company: text('company').notNull(),
  role: text('role').notNull(),
  /* todo | sent | interview | offer | rejected */
  status: text('status').notNull().default('todo'),
  offerUrl: text('offer_url').notNull().default(''),
  offerText: text('offer_text').notNull().default(''),
  contactName: text('contact_name').notNull().default(''),
  contactEmail: text('contact_email').notNull().default(''),
  contactPhone: text('contact_phone').notNull().default(''),
  notes: text('notes').notNull().default(''),
  /* Dates du calendrier français : « AAAA-MM-JJ », et « AAAA-MM-JJ HH:MM » pour l'entretien (sans fuseau). */
  appliedOn: text('applied_on'),
  followUpOn: text('follow_up_on'),
  interviewAt: text('interview_at'),
  archivedAt: moment('archived_at'),
  createdAt: at('created_at'),
  updatedAt: at('updated_at'),
}, (t) => [index('application_user_idx').on(t.userId, t.updatedAt)]);

/* Historique : création, changements de statut, relances, archivage. */
export const applicationEvent = pgTable('application_event', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  applicationId: uuid('application_id').notNull().references(() => application.id, { onDelete: 'cascade' }),
  /* created | status | followup | archived | restored */
  kind: text('kind').notNull(),
  fromStatus: text('from_status'),
  toStatus: text('to_status'),
  createdAt: at('created_at'),
}, (t) => [index('application_event_idx').on(t.applicationId, t.createdAt), index('application_event_user_idx').on(t.userId)]);

/* Phase 7 : rappels par e-mail. L'abonnement n'a pas de sécurité par ligne : il ne contient que l'identifiant du
   compte, et permet à la tâche d'envoi de trouver ses destinataires sans lire les données des autres. */
export const reminderSubscriber = pgTable('reminder_subscriber', {
  userId: userId().primaryKey(),
  createdAt: at('created_at'),
});

/* Un rappel n'est envoyé qu'une fois : (candidature, genre, échéance) est unique. */
export const reminderSent = pgTable('reminder_sent', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userId(),
  applicationId: uuid('application_id').notNull().references(() => application.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  dueKey: text('due_key').notNull(),
  sentAt: at('sent_at'),
}, (t) => [uniqueIndex('reminder_sent_unique').on(t.applicationId, t.kind, t.dueKey), index('reminder_sent_user_idx').on(t.userId, t.sentAt)]);

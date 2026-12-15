CREATE TABLE "reminder_sent" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"application_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"due_key" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminder_subscriber" (
	"user_id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "notify_interview" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "notify_follow_up" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "reminder_sent" ADD CONSTRAINT "reminder_sent_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_sent" ADD CONSTRAINT "reminder_sent_application_id_application_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."application"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_subscriber" ADD CONSTRAINT "reminder_subscriber_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reminder_sent_unique" ON "reminder_sent" USING btree ("application_id","kind","due_key");--> statement-breakpoint
CREATE INDEX "reminder_sent_user_idx" ON "reminder_sent" USING btree ("user_id","sent_at");--> statement-breakpoint
-- Les envois de rappels : chacun chez soi.
ALTER TABLE "reminder_sent" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "reminder_sent" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "reminder_sent_owner" ON "reminder_sent" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true));
--> statement-breakpoint
-- Aucun rappel n'a jamais été envoyé et aucun accord n'a été demandé : les choix par défaut des comptes existants
-- (cochés d'office) ne valent pas consentement. Ils sont remis à « non » ; la personne choisit.
ALTER TABLE "profile" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
UPDATE "profile" SET "notify_interview" = false, "notify_follow_up" = false;
--> statement-breakpoint
ALTER TABLE "profile" FORCE ROW LEVEL SECURITY;

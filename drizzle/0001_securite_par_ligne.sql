-- Custom SQL migration file, put your code below! --
-- Deuxième barrière entre les comptes : même une requête mal filtrée ne voit que les lignes du compte courant,
-- désigné par le réglage de transaction « app.user_id ». Sans lui, aucune ligne n'est visible.
ALTER TABLE "profile" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "profile" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "profile_owner" ON "profile" USING ("user_id" = current_setting('app.user_id', true)) WITH CHECK ("user_id" = current_setting('app.user_id', true));
--> statement-breakpoint
ALTER TABLE "consent" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "consent" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "consent_owner" ON "consent" USING ("user_id" = current_setting('app.user_id', true)) WITH CHECK ("user_id" = current_setting('app.user_id', true));
--> statement-breakpoint
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "audit_owner" ON "audit_log" USING ("user_id" = current_setting('app.user_id', true)) WITH CHECK ("user_id" = current_setting('app.user_id', true));
--> statement-breakpoint
-- Les journaux ne se réécrivent pas.
REVOKE UPDATE, DELETE ON "audit_log" FROM smartcv_app;
--> statement-breakpoint
REVOKE UPDATE, DELETE ON "consent" FROM smartcv_app;

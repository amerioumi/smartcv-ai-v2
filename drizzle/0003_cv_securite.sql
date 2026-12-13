-- Même isolement que pour le profil : sans compte désigné par « app.user_id », aucun CV n'est visible.
ALTER TABLE "cv" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "cv" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "cv_owner" ON "cv" USING ("user_id" = current_setting('app.user_id', true)) WITH CHECK ("user_id" = current_setting('app.user_id', true));
--> statement-breakpoint
ALTER TABLE "cv_version" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "cv_version" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Une version ne peut être rattachée qu'à un CV du même compte.
CREATE POLICY "cv_version_owner" ON "cv_version" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true) AND EXISTS (SELECT 1 FROM "cv" WHERE "cv"."id" = "cv_id" AND "cv"."user_id" = "cv_version"."user_id"));

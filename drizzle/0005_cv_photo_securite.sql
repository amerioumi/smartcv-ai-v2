-- La photo est une donnée personnelle : même isolement que les CV, et rattachée à un CV du même compte.
ALTER TABLE "cv_photo" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "cv_photo" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "cv_photo_owner" ON "cv_photo" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true) AND EXISTS (SELECT 1 FROM "cv" WHERE "cv"."id" = "cv_id" AND "cv"."user_id" = "cv_photo"."user_id"));

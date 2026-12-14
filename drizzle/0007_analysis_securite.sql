-- Les analyses contiennent le texte d'un CV : même isolement, et rattachement à un CV du même compte.
ALTER TABLE "analysis" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "analysis" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "analysis_owner" ON "analysis" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true) AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cv" WHERE "cv"."id" = "cv_id" AND "cv"."user_id" = "analysis"."user_id")));

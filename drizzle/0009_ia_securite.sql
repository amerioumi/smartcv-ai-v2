-- Consommation, lettres et entretiens : chaque compte ne voit que ses lignes. ai_budget ne contient
-- qu'un total mensuel, sans donnée personnelle.
ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "ai_usage" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "ai_usage_owner" ON "ai_usage" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true));
--> statement-breakpoint
ALTER TABLE "letter" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "letter" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "letter_owner" ON "letter" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true) AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cv" WHERE "cv"."id" = "cv_id" AND "cv"."user_id" = "letter"."user_id")));
--> statement-breakpoint
ALTER TABLE "interview" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "interview" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "interview_owner" ON "interview" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true));

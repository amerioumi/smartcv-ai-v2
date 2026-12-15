-- Candidatures : chaque compte ne voit que les siennes, et ne peut lier que son propre CV et sa propre lettre.
ALTER TABLE "application" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "application" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "application_owner" ON "application" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true)
    AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cv" WHERE "cv"."id" = "cv_id" AND "cv"."user_id" = "application"."user_id"))
    AND ("letter_id" IS NULL OR EXISTS (SELECT 1 FROM "letter" WHERE "letter"."id" = "letter_id" AND "letter"."user_id" = "application"."user_id")));
--> statement-breakpoint
ALTER TABLE "application_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "application_event" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "application_event_owner" ON "application_event" USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true)
    AND EXISTS (SELECT 1 FROM "application" WHERE "application"."id" = "application_id" AND "application"."user_id" = "application_event"."user_id"));

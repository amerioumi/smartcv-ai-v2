ALTER TABLE "ai_budget" ADD COLUMN "calls" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;
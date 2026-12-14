CREATE TABLE "cv_photo" (
	"cv_id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"source" "bytea" NOT NULL,
	"image" "bytea" NOT NULL,
	"cx" real NOT NULL,
	"cy" real NOT NULL,
	"zoom" real NOT NULL,
	"shown" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cv_photo" ADD CONSTRAINT "cv_photo_cv_id_cv_id_fk" FOREIGN KEY ("cv_id") REFERENCES "public"."cv"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cv_photo" ADD CONSTRAINT "cv_photo_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cv_photo_user_idx" ON "cv_photo" USING btree ("user_id");
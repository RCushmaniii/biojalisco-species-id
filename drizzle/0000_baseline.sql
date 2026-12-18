-- Baseline: the schema as it already existed in production on 2026-12-18,
-- when this project moved from `drizzle-kit push` to versioned migrations.
--
-- Every statement is IF NOT EXISTS on purpose. Production already had this
-- table and these four indexes, so applying the baseline there changes nothing
-- and only records the migration in drizzle.__drizzle_migrations. On an empty
-- database it creates everything. Do not copy this pattern into later
-- migrations: those should fail loudly when the database is not in the state
-- they expect.
CREATE TABLE IF NOT EXISTS "observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"image_url" text NOT NULL,
	"image_blob_pathname" text,
	"latitude" real,
	"longitude" real,
	"common_name" text,
	"nombre_comun" text,
	"scientific_name" text,
	"breed" text,
	"confidence" integer,
	"taxonomy" jsonb,
	"ecology" jsonb,
	"geography" jsonb,
	"conservation" jsonb,
	"similar_species" jsonb,
	"image_orientation" text,
	"featured" boolean DEFAULT false,
	"description" text,
	"descripcion" text,
	"fun_fact" text,
	"error" text,
	"suggestion" text,
	"location_info" jsonb,
	"image_metadata" jsonb,
	"gps_source" text,
	"elevation" integer,
	"environment_notes" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewer_notes" text,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"original_ai_identification" jsonb,
	"identified_at" timestamp with time zone DEFAULT now(),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_observations_user_id" ON "observations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_observations_created_at" ON "observations" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_observations_scientific_name" ON "observations" USING btree ("scientific_name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_observations_status" ON "observations" USING btree ("status");

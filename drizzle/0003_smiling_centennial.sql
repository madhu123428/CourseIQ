CREATE TABLE "user_courses" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"title" text NOT NULL,
	"progress" double precision DEFAULT 0 NOT NULL,
	"lessons_count" integer DEFAULT 10 NOT NULL,
	"completed_lessons" integer DEFAULT 0 NOT NULL,
	"next_lesson" text NOT NULL,
	"xp_reward" integer DEFAULT 100 NOT NULL,
	"gem_reward" integer DEFAULT 10 NOT NULL,
	"accent_color" text DEFAULT '#a855f7' NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_courses" ADD CONSTRAINT "user_courses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
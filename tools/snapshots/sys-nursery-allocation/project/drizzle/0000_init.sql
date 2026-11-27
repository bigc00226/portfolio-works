CREATE TABLE "children" (
	"id" text PRIMARY KEY NOT NULL,
	"household_id" text NOT NULL,
	"receipt_no" integer NOT NULL,
	"name" text NOT NULL,
	"birth" date NOT NULL,
	"applied_on" date NOT NULL,
	"prefs" jsonb NOT NULL,
	"together" boolean DEFAULT false NOT NULL,
	CONSTRAINT "children_receipt_no_unique" UNIQUE("receipt_no")
);
--> statement-breakpoint
CREATE TABLE "decisions" (
	"child_id" text PRIMARY KEY NOT NULL,
	"rank_no" integer NOT NULL,
	"nursery_id" text,
	"pref_rank" integer
);
--> statement-breakpoint
CREATE TABLE "households" (
	"id" text PRIMARY KEY NOT NULL,
	"guardians" jsonb NOT NULL,
	"single_parent" boolean DEFAULT false NOT NULL,
	"sibling_enrolled" boolean DEFAULT false NOT NULL,
	"return_from_leave" boolean DEFAULT false NOT NULL,
	"unlicensed_care" boolean DEFAULT false NOT NULL,
	"grandparent_at_home" boolean DEFAULT false NOT NULL,
	"income_tax" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nurseries" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seats" (
	"nursery_id" text NOT NULL,
	"class_age" integer NOT NULL,
	"vacancies" integer NOT NULL,
	CONSTRAINT "seats_nursery_id_class_age_pk" PRIMARY KEY("nursery_id","class_age")
);
--> statement-breakpoint
ALTER TABLE "children" ADD CONSTRAINT "children_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_child_id_children_id_fk" FOREIGN KEY ("child_id") REFERENCES "public"."children"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_nursery_id_nurseries_id_fk" FOREIGN KEY ("nursery_id") REFERENCES "public"."nurseries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seats" ADD CONSTRAINT "seats_nursery_id_nurseries_id_fk" FOREIGN KEY ("nursery_id") REFERENCES "public"."nurseries"("id") ON DELETE no action ON UPDATE no action;
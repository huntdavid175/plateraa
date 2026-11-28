CREATE TABLE "store_visits" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"business_date" date NOT NULL,
	"source" text NOT NULL,
	"referrer_host" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "visit_id" text;--> statement-breakpoint
ALTER TABLE "store_visits" ADD CONSTRAINT "store_visits_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "store_visits_business_date" ON "store_visits" USING btree ("tenant_id","business_date");--> statement-breakpoint
SELECT secure_tenant_tables();

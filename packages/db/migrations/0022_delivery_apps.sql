CREATE TYPE "public"."delivery_app_status" AS ENUM('REQUESTED', 'CONNECTED');--> statement-breakpoint
CREATE TABLE "delivery_app_links" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"platform" "order_source" NOT NULL,
	"store_ref" text NOT NULL,
	"status" "delivery_app_status" DEFAULT 'REQUESTED' NOT NULL,
	"requested_by" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"connected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "delivery_app_links" ADD CONSTRAINT "delivery_app_links_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_app_links" ADD CONSTRAINT "delivery_app_links_requested_by_staff_members_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "delivery_app_links_one_per_app" ON "delivery_app_links" USING btree ("tenant_id","platform");--> statement-breakpoint
CREATE INDEX "delivery_app_links_status" ON "delivery_app_links" USING btree ("status");--> statement-breakpoint
SELECT secure_tenant_tables();
CREATE TYPE "public"."delivery_details_status" AS ENUM('WAITING', 'CONFIRMED');--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_details_status" "delivery_details_status";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_area" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_fee_pending" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_link_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_link_failure" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_link_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_link_claimed_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "orders_delivery_link_due" ON "orders" USING btree ("created_at") WHERE delivery_details_status is not null and delivery_link_sent_at is null;
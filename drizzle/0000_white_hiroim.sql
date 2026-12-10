CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"actor_role" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"before_json" jsonb,
	"after_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menu_items" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"price_paise" integer NOT NULL,
	"stock_qty" integer DEFAULT 0 NOT NULL,
	"in_stock" boolean DEFAULT true NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_combo" boolean DEFAULT false NOT NULL,
	"savings_paise" integer,
	"is_veg" boolean DEFAULT true NOT NULL,
	"icon" text DEFAULT 'popcorn' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_menu_price_non_neg" CHECK ("menu_items"."price_paise" >= 0),
	CONSTRAINT "chk_menu_stock_non_neg" CHECK ("menu_items"."stock_qty" >= 0)
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"item_id" text NOT NULL,
	"name" text NOT NULL,
	"unit_price_paise" integer NOT NULL,
	"quantity" integer NOT NULL,
	"line_total_paise" integer NOT NULL,
	CONSTRAINT "chk_order_item_qty_pos" CHECK ("order_items"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"idempotency_key" text NOT NULL,
	"token" text,
	"token_scope" text NOT NULL,
	"razorpay_order_id" text,
	"razorpay_payment_id" text,
	"screen_number" integer NOT NULL,
	"movie_name" text NOT NULL,
	"show_id" text,
	"customer_name" text NOT NULL,
	"seat_number" text NOT NULL,
	"phone" text NOT NULL,
	"pickup_timing" text DEFAULT 'during_interval' NOT NULL,
	"status" text DEFAULT 'pending_payment' NOT NULL,
	"subtotal_paise" integer NOT NULL,
	"tax_paise" integer NOT NULL,
	"platform_fee_paise" integer DEFAULT 0 NOT NULL,
	"total_paise" integer NOT NULL,
	"tax_rate_bps" integer DEFAULT 500 NOT NULL,
	"gst_number" text NOT NULL,
	"upi_ref" text,
	"refund_requested" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "screens" (
	"screen_number" integer PRIMARY KEY NOT NULL,
	"auto_schedule" boolean DEFAULT true NOT NULL,
	"ordering_open" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"slug" text DEFAULT 'grand-cinema' NOT NULL,
	"name" text DEFAULT 'GRAND CINEMA' NOT NULL,
	"tagline" text DEFAULT 'Interval Snacks, Delivered Hot' NOT NULL,
	"gst_number" text DEFAULT '29ABCDE1234F1Z5' NOT NULL,
	"tax_rate_bps" integer DEFAULT 500 NOT NULL,
	"platform_fee_paise" integer DEFAULT 500 NOT NULL,
	"support_phone" text DEFAULT '+91 80 4123 4567' NOT NULL,
	"ebill_footer_note" text DEFAULT 'Show this token at the counter when status turns Ready.' NOT NULL,
	"cutoff_before_interval_minutes" integer DEFAULT 15 NOT NULL,
	"payment_hold_minutes" integer DEFAULT 5 NOT NULL,
	"pause_all_ordering" boolean DEFAULT false NOT NULL,
	"screen_count" integer DEFAULT 3 NOT NULL,
	"screen_token_prefixes" jsonb DEFAULT '{"1":"A","2":"B","3":"C"}'::jsonb NOT NULL,
	"staff_pin" text DEFAULT '1234' NOT NULL,
	"admin_email" text DEFAULT 'admin@cinema.com' NOT NULL,
	"admin_password_hash" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shows" (
	"id" text PRIMARY KEY NOT NULL,
	"screen_number" integer NOT NULL,
	"movie_name" text NOT NULL,
	"start_time" text NOT NULL,
	"interval_start_time" text NOT NULL,
	"interval_end_time" text NOT NULL,
	"end_time" text NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_item_id_menu_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."menu_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shows" ADD CONSTRAINT "shows_screen_number_screens_screen_number_fk" FOREIGN KEY ("screen_number") REFERENCES "public"."screens"("screen_number") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_audit_entity_created" ON "audit_log" USING btree ("entity_type","entity_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_menu_category_stock" ON "menu_items" USING btree ("category","in_stock");--> statement-breakpoint
CREATE INDEX "idx_order_items_order_id" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_orders_idempotency_key" ON "orders" USING btree ("idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_orders_token_scope" ON "orders" USING btree ("token_scope","token");--> statement-breakpoint
CREATE INDEX "idx_orders_screen_status_created" ON "orders" USING btree ("screen_number","status","created_at");--> statement-breakpoint
CREATE INDEX "idx_orders_phone_created" ON "orders" USING btree ("phone","created_at");--> statement-breakpoint
CREATE INDEX "idx_orders_status_expires" ON "orders" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "idx_orders_updated_at" ON "orders" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "idx_shows_screen_start" ON "shows" USING btree ("screen_number","start_time");
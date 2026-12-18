import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  slug: text("slug").notNull().default("grand-cinema"),
  name: text("name").notNull().default("GRAND CINEMA"),
  ownerName: text("owner_name").notNull().default(""),
  theatreAddress: text("theatre_address").notNull().default(""),
  tagline: text("tagline").notNull().default("Interval Snacks, Delivered Hot"),
  gstNumber: text("gst_number").notNull().default("29ABCDE1234F1Z5"),
  fssaiNumber: text("fssai_number").notNull().default(""),
  // Basis points (500 = 5.00%) so tax & fee math stays 100% integer.
  taxRateBps: integer("tax_rate_bps").notNull().default(500),
  platformFeePaise: integer("platform_fee_paise").notNull().default(500),
  platformFeeBps: integer("platform_fee_bps").notNull().default(200),
  supportPhone: text("support_phone").notNull().default("+91 80 4123 4567"),
  ebillFooterNote: text("ebill_footer_note")
    .notNull()
    .default("Show this token at the counter when status turns Ready."),
  openBeforeShowMinutes: integer("open_before_show_minutes")
    .notNull()
    .default(10),
  cutoffBeforeIntervalMinutes: integer("cutoff_before_interval_minutes")
    .notNull()
    .default(15),
  paymentHoldMinutes: integer("payment_hold_minutes").notNull().default(5),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
  pauseAllOrdering: boolean("pause_all_ordering").notNull().default(false),
  screenCount: integer("screen_count").notNull().default(3),
  screenTokenPrefixes: jsonb("screen_token_prefixes")
    .$type<Record<number, string>>()
    .notNull()
    .default({ 1: "A", 2: "B", 3: "C" }),
  menuCategories: jsonb("menu_categories")
    .$type<Array<{ id: string; label: string }>>()
    .notNull()
    .default([
      { id: "popcorn", label: "Popcorn" },
      { id: "drinks", label: "Drinks" },
      { id: "snacks", label: "Snacks" },
      { id: "combos", label: "Combos" },
    ]),
  staffPin: text("staff_pin").notNull().default("1234"),
  adminEmail: text("admin_email").notNull().default("admin@cinema.com"),
  adminPasswordHash: text("admin_password_hash"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const screens = pgTable("screens", {
  screenNumber: integer("screen_number").primaryKey(),
  autoSchedule: boolean("auto_schedule").notNull().default(true),
  orderingOpen: boolean("ordering_open").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const shows = pgTable(
  "shows",
  {
    id: text("id").primaryKey(),
    screenNumber: integer("screen_number")
      .notNull()
      .references(() => screens.screenNumber, { onDelete: "cascade" }),
    movieName: text("movie_name").notNull(),
    startTime: text("start_time").notNull(),
    intervalStartTime: text("interval_start_time").notNull(),
    intervalEndTime: text("interval_end_time").notNull(),
    endTime: text("end_time").notNull(),
    paused: boolean("paused").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_shows_screen_start").on(table.screenNumber, table.startTime),
  ]
);

export const menuItems = pgTable(
  "menu_items",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    pricePaise: integer("price_paise").notNull(),
    stockQty: integer("stock_qty").notNull().default(0),
    inStock: boolean("in_stock").notNull().default(true),
    description: text("description").notNull().default(""),
    isFeatured: boolean("is_featured").notNull().default(false),
    isCombo: boolean("is_combo").notNull().default(false),
    savingsPaise: integer("savings_paise"),
    isVeg: boolean("is_veg").notNull().default(true),
    icon: text("icon").notNull().default("popcorn"),
    imageUrl: text("image_url"),
    archived: boolean("archived").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("chk_menu_price_non_neg", sql`${table.pricePaise} >= 0`),
    check("chk_menu_stock_non_neg", sql`${table.stockQty} >= 0`),
    index("idx_menu_category_stock").on(table.category, table.inStock),
  ]
);

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    idempotencyKey: text("idempotency_key").notNull(),
    token: text("token"),
    // Scope for uniqueness, e.g. "2026-12-10#show-2-1"
    tokenScope: text("token_scope").notNull(),
    razorpayOrderId: text("razorpay_order_id"),
    razorpayPaymentId: text("razorpay_payment_id"),
    screenNumber: integer("screen_number").notNull(),
    movieName: text("movie_name").notNull(),
    showId: text("show_id"),
    customerName: text("customer_name").notNull(),
    seatNumber: text("seat_number").notNull(),
    phone: text("phone").notNull(),
    pickupTiming: text("pickup_timing").notNull().default("during_interval"),
    status: text("status").notNull().default("pending_payment"),
    subtotalPaise: integer("subtotal_paise").notNull(),
    taxPaise: integer("tax_paise").notNull(),
    platformFeePaise: integer("platform_fee_paise").notNull().default(0),
    totalPaise: integer("total_paise").notNull(),
    taxRateBps: integer("tax_rate_bps").notNull().default(500),
    gstNumber: text("gst_number").notNull(),
    upiRef: text("upi_ref"),
    refundRequested: boolean("refund_requested").notNull().default(false),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    readyAt: timestamp("ready_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("uq_orders_idempotency_key").on(table.idempotencyKey),
    uniqueIndex("uq_orders_token_scope").on(table.tokenScope, table.token),
    index("idx_orders_screen_status_created").on(
      table.screenNumber,
      table.status,
      table.createdAt
    ),
    index("idx_orders_phone_created").on(table.phone, table.createdAt),
    index("idx_orders_status_expires").on(table.status, table.expiresAt),
    index("idx_orders_updated_at").on(table.updatedAt),
    index("idx_orders_created_at").on(table.createdAt),
    index("idx_orders_razorpay_order_id").on(table.razorpayOrderId),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => menuItems.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    unitPricePaise: integer("unit_price_paise").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotalPaise: integer("line_total_paise").notNull(),
  },
  (table) => [
    check("chk_order_item_qty_pos", sql`${table.quantity} > 0`),
    index("idx_order_items_order_id").on(table.orderId),
  ]
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: serial("id").primaryKey(),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeJson: jsonb("before_json"),
    afterJson: jsonb("after_json"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_audit_entity_created").on(
      table.entityType,
      table.entityId,
      table.createdAt
    ),
    index("idx_audit_log_created_at").on(table.createdAt),
  ]
);

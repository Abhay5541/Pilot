import { z } from "zod";

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "accepted",
  "preparing",
  "packing",
  "ready",
  "collected",
  "cancelled",
  "refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PICKUP_TIMINGS = ["before_interval", "during_interval"] as const;
export type PickupTiming = (typeof PICKUP_TIMINGS)[number];

export const MENU_CATEGORIES = [
  "popcorn",
  "drinks",
  "snacks",
  "combos",
] as const;
export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export const ERROR_CODES = [
  "SOLD_OUT",
  "ORDERING_CLOSED",
  "INVALID_QR",
  "PAYMENT_FAILED",
  "PAYMENT_PENDING",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/**
 * Format integer paise (e.g. 15000 = Rs 150) for display.
 */
export function formatRupees(paise: number): string {
  const rupees = paise / 100;
  return Number.isInteger(rupees)
    ? `₹${rupees.toLocaleString("en-IN")}`
    : `₹${rupees.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
}

/**
 * Map every server ErrorCode to its corresponding route in one place.
 */
export function getErrorRoute(code: ErrorCode, orderId?: string): string {
  switch (code) {
    case "ORDERING_CLOSED":
      return "/closed";
    case "INVALID_QR":
      return "/invalid";
    case "PAYMENT_FAILED":
      return orderId ? `/order/${orderId}/failed` : "/find";
    case "PAYMENT_PENDING":
      return orderId ? `/order/${orderId}/pending` : "/find";
    case "SOLD_OUT":
      return "#sold-out";
  }
}

export interface TheatreConfig {
  slug: string;
  name: string;
  tagline: string;
  taxRate: number;
}

export const THEATRE_CONFIG: TheatreConfig = {
  slug: "grand-cinema",
  name: "GRAND CINEMA",
  tagline: "Order now, collect at the interval",
  taxRate: 0.05,
};

export interface TheatreSettings {
  slug: string;
  name: string;
  tagline: string;
  gstNumber: string;
  taxRate: number;
  platformFeePaise: number;
  supportPhone: string;
  ebillFooterNote: string;
  cutoffBeforeIntervalMinutes: number;
  paymentHoldMinutes: number;
  lowStockThreshold: number;
  pauseAllOrdering: boolean;
  screenCount: number;
  screenTokenPrefixes: Record<number, string>;
  pickupCounterLabel: string;
  tokenPrefix: string;
  uncollectedHoldWindow: string;
  staffPin: string;
}

export interface ShowSlot {
  id: string;
  screenNumber: number;
  movieName: string;
  startTime: string;
  intervalStartTime: string;
  intervalEndTime: string;
  endTime: string;
  paused?: boolean;
}

export interface ScreenInfo {
  theatreSlug: string;
  theatreName: string;
  screenNumber: number;
  movieName: string;
  showTime: string;
  intervalTime?: string;
  autoSchedule?: boolean;
  intervalInMinutes: number;
  orderingClosesInMinutes?: number;
  orderingClosesAt?: string;
  orderingClosesAtMs?: number;
  orderingOpen: boolean;
  activeShowId?: string;
}

export const MENU_ITEM_ICONS = [
  "popcorn",
  "caramel_popcorn",
  "cola",
  "masala_soda",
  "nachos",
  "samosa",
  "nuggets",
  "chicken_popcorn",
  "combo",
] as const;

export type MenuItemIcon = (typeof MENU_ITEM_ICONS)[number];

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  pricePaise: number;
  description?: string;
  icon: MenuItemIcon;
  imageUrl?: string;
  stockQty: number;
  inStock: boolean;
  isVeg?: boolean;
  isCombo?: boolean;
  isFeatured?: boolean;
  savingsPaise?: number;
}

export interface MenuResponse {
  screen: ScreenInfo;
  items: MenuItem[];
  featuredCombo: MenuItem | null;
  topPickIds: string[];
}

export interface OrderLineItem {
  itemId: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
}

export interface Order {
  id: string;
  token: string;
  theatreSlug: string;
  theatreName: string;
  screenNumber: number;
  movieName: string;
  showTime?: string;
  customerName: string;
  seatNumber: string;
  phone: string;
  pickupTiming: PickupTiming;
  items: OrderLineItem[];
  subtotalPaise: number;
  taxPaise: number;
  platformFeePaise?: number;
  taxRate?: number;
  gstNumber?: string;
  totalPaise: number;
  status: OrderStatus;
  upiRef?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  collectedAt?: string;
  refundRequested?: boolean;
  refundRequestedAt?: string;
  refundedAt?: string;
}

export const CreateOrderItemSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
  variant: z.string().trim().max(80).optional(),
});

export const CreateOrderSchema = z.object({
  theatreSlug: z.string().min(1),
  screenNumber: z.number().int().min(1),
  customerName: z.string().trim().min(2, "Enter your name").max(100, "Name is too long"),
  seatNumber: z.string().trim().min(1, "Enter your seat number").max(20, "Seat number is too long"),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{10,15}$/, "Enter a valid 10-digit mobile number")
    .refine(
      (val) => val.replace(/\D/g, "").length >= 10,
      "Enter a valid 10-digit mobile number"
    ),
  pickupTiming: z.enum(PICKUP_TIMINGS),
  items: z.array(CreateOrderItemSchema).min(1, "Cart cannot be empty").max(50, "Too many items in cart"),
  idempotencyKey: z.string().min(8),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export const UpdateOrderStatusSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum(ORDER_STATUSES).optional(),
  refundRequested: z.boolean().optional(),
});

export type DataResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: ErrorCode;
      message: string;
      unavailableItemIds?: string[];
    };

export type OwnerRange = "today" | "7d" | "30d" | "custom";

export interface OwnerSummary {
  theatreName: string;
  pauseAllOrdering: boolean;
  activeScreensCount: number;
  totalScreensCount: number;
  range: OwnerRange;
  fromDate?: string;
  toDate?: string;
  netRevenuePaise: number;
  grossRevenuePaise: number;
  refundedPaise: number;
  paidOrderCount: number;
  collectedCount: number;
  uncollectedReadyCount: number;
  refundRequestedCount: number;
  cancelledCount: number;
  aovPaise: number;
  avgPrepSeconds: number | null;
  prepSampleCount: number;
  yesterdayNetRevenuePaise: number;
  revenueDeltaPct: number | null;
  trend: Array<{ label: string; revenuePaise: number; orders: number }>;
  byScreen: Array<{ screenNumber: number; revenuePaise: number; orders: number }>;
  byMovie: Array<{ movieName: string; revenuePaise: number; orders: number }>;
  topItems: Array<{ name: string; quantity: number; revenuePaise: number }>;
  lowStockCount: number;
  soldOutCount: number;
  recentAudits: Array<{
    id: number;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
  }>;
  generatedAt: string;
}

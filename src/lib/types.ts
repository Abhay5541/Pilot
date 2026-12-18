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

export interface MenuCategoryDef {
  id: string;
  label: string;
}

export const DEFAULT_MENU_CATEGORIES: MenuCategoryDef[] = [
  { id: "popcorn", label: "Popcorn" },
  { id: "drinks", label: "Drinks" },
  { id: "snacks", label: "Snacks" },
  { id: "combos", label: "Combos" },
];

export const MENU_CATEGORIES = [
  "popcorn",
  "drinks",
  "snacks",
  "combos",
] as const;
export type MenuCategory = string;

export function formatCategoryLabel(
  id: string,
  categories?: MenuCategoryDef[]
): string {
  const found = categories?.find((c) => c.id === id);
  if (found) return found.label;
  const def = DEFAULT_MENU_CATEGORIES.find((c) => c.id === id);
  if (def) return def.label;
  return id
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function slugifyCategory(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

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
  ownerName: string;
  theatreAddress: string;
  tagline: string;
  gstNumber: string;
  fssaiNumber: string;
  taxRate: number;
  platformFeeRate: number;
  supportPhone: string;
  ebillFooterNote: string;
  openBeforeShowMinutes: number;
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
  menuCategories: MenuCategoryDef[];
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
  showStatus?: "running" | "pre_open" | "upcoming" | "ended" | "none";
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
  categories: MenuCategoryDef[];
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
  seatNumber: z.string().trim().min(1).max(20).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+]?[0-9\s-]{10,15}$/, "Enter a valid 10-digit mobile number")
    .refine(
      (val) => val.replace(/\D/g, "").length >= 10,
      "Enter a valid 10-digit mobile number"
    )
    .optional(),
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

export interface OwnerScreenShowItem {
  showId?: string;
  movieName: string;
  startTime: string;
  status: "running" | "upcoming" | "ended" | "unscheduled";
  orders: number;
  revenuePaise: number;
}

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
  yesterdayNetRevenuePaise: number;
  revenueDeltaPct: number | null;
  trend: Array<{ label: string; revenuePaise: number; orders: number }>;
  byScreen: Array<{
    screenNumber: number;
    orderingOpen: boolean;
    activeMovieName: string;
    revenuePaise: number;
    orders: number;
    shows: OwnerScreenShowItem[];
  }>;
  lowStockCount: number;
  soldOutCount: number;
  generatedAt: string;
}

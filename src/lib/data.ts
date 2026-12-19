import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lt,
  lte,
  max,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { getDb } from "./db";
import {
  auditLog,
  menuItems,
  orderItems,
  orders,
  screens,
  settings,
  shows,
} from "./db/schema";
import { ensureSeeded } from "./db/seed";
import {
  CreateOrderInput,
  CreateOrderSchema,
  DataResult,
  DEFAULT_MENU_CATEGORIES,
  MenuCategory,
  MenuCategoryDef,
  MenuItem,
  MenuItemIcon,
  MenuResponse,
  OwnerRange,
  OwnerSummary,
  Order,
  OrderLineItem,
  OrderStatus,
  PickupTiming,
  ScreenInfo,
  ShowSlot,
  slugifyCategory,
  THEATRE_CONFIG,
  TheatreSettings,
} from "./types";

export { THEATRE_CONFIG };

type DbExecutor = ReturnType<typeof getDb>;

const VALID_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["paid", "cancelled"],
  paid: ["accepted", "preparing", "packing", "ready", "collected", "refunded"],
  accepted: ["paid", "preparing", "packing", "ready", "collected", "refunded"],
  preparing: ["accepted", "packing", "ready", "collected", "refunded"],
  packing: ["preparing", "ready", "collected", "refunded"],
  ready: ["preparing", "collected", "refunded"],
  collected: ["ready", "refunded"],
  cancelled: [],
  refunded: [],
};

class SoldOutRollbackError extends Error {
  unavailableItemIds: string[];
  constructor(ids: string[]) {
    super("SOLD_OUT");
    this.unavailableItemIds = ids;
  }
}

class DomainRejectionError extends Error {
  code: "INVALID_QR" | "ORDERING_CLOSED" | "PAYMENT_PENDING";
  constructor(
    code: "INVALID_QR" | "ORDERING_CLOSED" | "PAYMENT_PENDING",
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

const IST_OFFSET_MS = 330 * 60_000;

function parseTodayTimeMs(timeStr?: string): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate();

  const match12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (match12) {
    let hours = Number.parseInt(match12[1], 10);
    const mins = Number.parseInt(match12[2], 10);
    const meridiem = match12[3].toUpperCase();
    if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return null;
    if (meridiem === "PM" && hours !== 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
    return Date.UTC(year, month, day, hours, mins, 0, 0) - IST_OFFSET_MS;
  }
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const hours = Number.parseInt(match24[1], 10);
    const mins = Number.parseInt(match24[2], 10);
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    return Date.UTC(year, month, day, hours, mins, 0, 0) - IST_OFFSET_MS;
  }
  return null;
}

function defaultTokenPrefixForScreen(screenNumber: number): string {
  if (screenNumber >= 1 && screenNumber <= 26) {
    return String.fromCharCode(64 + screenNumber);
  }
  return `S${screenNumber}`;
}

function createPublicOrderId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ord_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  }
  return `ord_${Math.random().toString(36).slice(2, 14)}${Math.random().toString(36).slice(2, 6)}`;
}

function toShowSlot(row: typeof shows.$inferSelect): ShowSlot {
  return {
    id: row.id,
    screenNumber: row.screenNumber,
    movieName: row.movieName,
    startTime: row.startTime,
    intervalStartTime: row.intervalStartTime,
    intervalEndTime: row.intervalEndTime,
    endTime: row.endTime,
    paused: row.paused,
  };
}

function toMenuItem(row: typeof menuItems.$inferSelect): MenuItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category as MenuCategory,
    pricePaise: row.pricePaise,
    description: row.description || undefined,
    icon: row.icon as MenuItem["icon"],
    imageUrl: row.imageUrl ?? undefined,
    stockQty: row.stockQty,
    inStock: row.inStock,
    isVeg: row.isVeg,
    isCombo: row.isCombo,
    isFeatured: row.isFeatured,
    savingsPaise: row.savingsPaise ?? undefined,
  };
}

function normalizeMenuCategories(
  raw?: Array<{ id?: string; label?: string }> | null
): MenuCategoryDef[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_MENU_CATEGORIES;
  }
  const seen = new Set<string>();
  const out: MenuCategoryDef[] = [];
  for (const entry of raw) {
    const label = typeof entry?.label === "string" ? entry.label.trim() : "";
    const id =
      typeof entry?.id === "string" && entry.id.trim()
        ? slugifyCategory(entry.id)
        : slugifyCategory(label);
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label: label.slice(0, 40) });
  }
  return out.length > 0 ? out : DEFAULT_MENU_CATEGORIES;
}

function toTheatreSettings(
  row: typeof settings.$inferSelect,
  screenRows: Array<typeof screens.$inferSelect>
): TheatreSettings {
  const prefixes: Record<number, string> = { ...(row.screenTokenPrefixes ?? {}) };
  for (const s of screenRows) {
    if (!prefixes[s.screenNumber]) {
      prefixes[s.screenNumber] = defaultTokenPrefixForScreen(s.screenNumber);
    }
  }
  const taxRate = row.taxRateBps / 10000;
  THEATRE_CONFIG.slug = row.slug;
  THEATRE_CONFIG.name = row.name;
  THEATRE_CONFIG.tagline = row.tagline;
  THEATRE_CONFIG.taxRate = taxRate;

  return {
    slug: row.slug,
    name: row.name,
    ownerName: row.ownerName ?? "",
    theatreAddress: row.theatreAddress ?? "",
    tagline: row.tagline,
    gstNumber: row.gstNumber,
    fssaiNumber: row.fssaiNumber ?? "",
    taxRate,
    platformFeeRate: (row.platformFeeBps ?? 0) / 10000,
    supportPhone: row.supportPhone,
    ebillFooterNote: row.ebillFooterNote,
    openBeforeShowMinutes: row.openBeforeShowMinutes ?? 10,
    cutoffBeforeIntervalMinutes: row.cutoffBeforeIntervalMinutes,
    paymentHoldMinutes: row.paymentHoldMinutes,
    lowStockThreshold: row.lowStockThreshold,
    pauseAllOrdering: row.pauseAllOrdering,
    screenCount: screenRows.length || row.screenCount,
    screenTokenPrefixes: prefixes,
    pickupCounterLabel: "QR pickup counter",
    tokenPrefix: prefixes[1] ?? "A",
    uncollectedHoldWindow: "Show end + 30 min",
    staffPin: row.staffPin,
    menuCategories: normalizeMenuCategories(row.menuCategories),
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const PRE_SHOW_OPEN_MS = 10 * 60_000;

function normalizeShowSpan(
  startTime: string,
  intervalStartTime: string,
  intervalEndTime: string,
  endTime: string
): {
  startMs: number;
  intStartMs: number;
  intEndMs: number;
  endMs: number;
} | null {
  const startMs = parseTodayTimeMs(startTime);
  let intStartMs = parseTodayTimeMs(intervalStartTime);
  let intEndMs = parseTodayTimeMs(intervalEndTime);
  let endMs = parseTodayTimeMs(endTime);
  if (
    startMs === null ||
    intStartMs === null ||
    intEndMs === null ||
    endMs === null
  ) {
    return null;
  }
  if (intStartMs <= startMs) intStartMs += DAY_MS;
  if (intEndMs < intStartMs) intEndMs += DAY_MS;
  if (endMs <= intEndMs) endMs += DAY_MS;
  return { startMs, intStartMs, intEndMs, endMs };
}

function pickActiveShowForScreen(
  screenNumber: number,
  allShows: ShowSlot[],
  preShowOpenMs = PRE_SHOW_OPEN_MS
): ShowSlot | undefined {
  const screenShows = allShows
    .filter((s) => s.screenNumber === screenNumber)
    .slice()
    .sort((a, b) => (parseTodayTimeMs(a.startTime) ?? 0) - (parseTodayTimeMs(b.startTime) ?? 0));
  if (screenShows.length === 0) return undefined;

  const now = Date.now();
  const running = screenShows.find((s) => {
    const span = normalizeShowSpan(
      s.startTime,
      s.intervalStartTime,
      s.intervalEndTime,
      s.endTime
    );
    if (!span) return false;
    const activeToday = now >= span.startMs && now <= span.endMs;
    const activeFromYesterday =
      now >= span.startMs - DAY_MS && now <= span.endMs - DAY_MS;
    return activeToday || activeFromYesterday;
  });
  if (running) return running;

  const preOpen = screenShows.find((s) => {
    const span = normalizeShowSpan(
      s.startTime,
      s.intervalStartTime,
      s.intervalEndTime,
      s.endTime
    );
    if (!span) return false;
    const preToday =
      now >= span.startMs - preShowOpenMs && now < span.startMs;
    const preTomorrow =
      now >= span.startMs + DAY_MS - preShowOpenMs &&
      now < span.startMs + DAY_MS;
    return preToday || preTomorrow;
  });
  if (preOpen) return preOpen;

  const upcoming = screenShows.find((s) => {
    const span = normalizeShowSpan(
      s.startTime,
      s.intervalStartTime,
      s.intervalEndTime,
      s.endTime
    );
    return span !== null && now <= span.endMs;
  });
  return upcoming ?? screenShows[screenShows.length - 1];
}

function resolveScreenState(
  raw: typeof screens.$inferSelect,
  allShows: ShowSlot[],
  cfg: typeof settings.$inferSelect
): ScreenInfo {
  const preShowOpenMs = Math.max(
    0,
    (cfg.openBeforeShowMinutes ?? 10) * 60_000
  );
  const activeShow = pickActiveShowForScreen(
    raw.screenNumber,
    allShows,
    preShowOpenMs
  );
  if (!activeShow) {
    return {
      theatreSlug: cfg.slug,
      theatreName: cfg.name,
      screenNumber: raw.screenNumber,
      movieName: "No show scheduled",
      showTime: "",
      intervalTime: "",
      activeShowId: undefined,
      showStatus: "none",
      autoSchedule: raw.autoSchedule,
      intervalInMinutes: 0,
      orderingOpen: false,
    };
  }

  const rawSpan = normalizeShowSpan(
    activeShow.startTime,
    activeShow.intervalStartTime,
    activeShow.intervalEndTime,
    activeShow.endTime
  );
  const now = Date.now();
  const isYesterdaySpan =
    rawSpan !== null &&
    !(now >= rawSpan.startMs && now <= rawSpan.endMs) &&
    now >= rawSpan.startMs - DAY_MS &&
    now <= rawSpan.endMs - DAY_MS;
  const isTomorrowPreOpen =
    rawSpan !== null &&
    !isYesterdaySpan &&
    !(now >= rawSpan.startMs && now <= rawSpan.endMs) &&
    now >= rawSpan.startMs + DAY_MS - preShowOpenMs &&
    now < rawSpan.startMs + DAY_MS;
  const shift = isYesterdaySpan ? DAY_MS : isTomorrowPreOpen ? -DAY_MS : 0;
  const startMs = rawSpan ? rawSpan.startMs - shift : 0;
  const intervalMs = rawSpan ? rawSpan.intStartMs - shift : 0;
  const endMs = rawSpan ? rawSpan.endMs - shift : 0;
  const openAtMs = startMs - preShowOpenMs;

  const showStatus: ScreenInfo["showStatus"] = !rawSpan
    ? "none"
    : now >= startMs && now <= endMs
      ? "running"
      : now >= openAtMs && now < startMs
        ? "pre_open"
        : now < openAtMs
          ? "upcoming"
          : "ended";

  const resolved: ScreenInfo = {
    theatreSlug: cfg.slug,
    theatreName: cfg.name,
    screenNumber: raw.screenNumber,
    movieName: activeShow.movieName,
    showTime: activeShow.startTime,
    intervalTime: activeShow.intervalStartTime,
    activeShowId: activeShow.id,
    showStatus,
    autoSchedule: raw.autoSchedule,
    intervalInMinutes: 0,
    orderingOpen: raw.orderingOpen,
  };

  if (cfg.pauseAllOrdering || activeShow.paused) {
    return {
      ...resolved,
      orderingOpen: false,
      intervalInMinutes: 0,
    };
  }

  if (!raw.autoSchedule) {
    return {
      ...resolved,
      orderingOpen: raw.orderingOpen,
      intervalInMinutes: 0,
    };
  }

  if (!rawSpan) {
    return {
      ...resolved,
      orderingOpen: false,
      intervalInMinutes: 0,
    };
  }
  const intervalInMinutes = Math.max(0, Math.ceil((intervalMs - now) / 60_000));
  const cutoffMs = intervalMs - cfg.cutoffBeforeIntervalMinutes * 60_000;
  const orderingClosesInMinutes = Math.max(0, Math.ceil((cutoffMs - now) / 60_000));
  const orderingClosesAt = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(cutoffMs))
    .toUpperCase();
  const orderingOpen =
    now >= openAtMs &&
    now < cutoffMs &&
    now <= endMs;

  return {
    ...resolved,
    intervalInMinutes,
    orderingClosesInMinutes,
    orderingClosesAt,
    orderingClosesAtMs: cutoffMs,
    orderingOpen,
  };
}

async function hydrateOrders(
  db: DbExecutor,
  orderRows: Array<typeof orders.$inferSelect>,
  cfg: typeof settings.$inferSelect
): Promise<Order[]> {
  if (orderRows.length === 0) return [];
  const ids = orderRows.map((o) => o.id);
  const itemRows: Array<typeof orderItems.$inferSelect> = [];
  const CHUNK_SIZE = 500;
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    const rows = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, chunk));
    itemRows.push(...rows);
  }

  const itemsByOrder = new Map<string, OrderLineItem[]>();
  for (const row of itemRows) {
    const list = itemsByOrder.get(row.orderId) ?? [];
    list.push({
      itemId: row.itemId,
      name: row.name,
      quantity: row.quantity,
      unitPricePaise: row.unitPricePaise,
      lineTotalPaise: row.lineTotalPaise,
    });
    itemsByOrder.set(row.orderId, list);
  }

  return orderRows.map((o) => ({
    id: o.id,
    token: o.token ?? "A-000",
    theatreSlug: cfg.slug,
    theatreName: cfg.name,
    screenNumber: o.screenNumber,
    movieName: o.movieName,
    customerName: o.customerName,
    seatNumber: o.seatNumber,
    phone: o.phone,
    pickupTiming: o.pickupTiming as PickupTiming,
    items: itemsByOrder.get(o.id) ?? [],
    subtotalPaise: o.subtotalPaise,
    taxPaise: o.taxPaise,
    platformFeePaise: o.platformFeePaise,
    taxRate: o.taxRateBps / 10000,
    gstNumber: o.gstNumber,
    totalPaise: o.totalPaise,
    status: o.status as OrderStatus,
    upiRef: o.upiRef ?? undefined,
    refundRequested: o.refundRequested,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    expiresAt: o.expiresAt?.toISOString(),
  }));
}

async function appendAudit(
  db: DbExecutor,
  actorRole: string,
  action: string,
  entityType: string,
  entityId: string,
  beforeJson: unknown,
  afterJson: unknown
): Promise<void> {
  await db.insert(auditLog).values({
    actorRole,
    action,
    entityType,
    entityId,
    beforeJson: beforeJson ?? null,
    afterJson: afterJson ?? null,
  });
}

let lastExpireCheckMs = 0;
const EXPIRE_THROTTLE_MS = 15_000;

async function expireStalePendingOrders(
  db: DbExecutor,
  force = false
): Promise<void> {
  const nowMs = Date.now();
  if (!force && nowMs - lastExpireCheckMs < EXPIRE_THROTTLE_MS) {
    return;
  }
  lastExpireCheckMs = nowMs;
  const now = new Date(nowMs);
  const expiredRows = await db
    .update(orders)
    .set({ status: "cancelled", updatedAt: now })
    .where(and(eq(orders.status, "pending_payment"), lt(orders.expiresAt, now)))
    .returning({ id: orders.id });

  if (expiredRows.length === 0) return;

  const expiredIds = expiredRows.map((r) => r.id);
  const lines = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, expiredIds));

  for (const line of lines) {
    await db
      .update(menuItems)
      .set({
        stockQty: sql`${menuItems.stockQty} + ${line.quantity}`,
        inStock: true,
        updatedAt: now,
      })
      .where(eq(menuItems.id, line.itemId));
  }
}

async function loadSettingsRow(db: DbExecutor) {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  if (!row) {
    throw new Error("Settings row missing after seed.");
  }
  return row;
}

export async function getMenu(
  theatreSlug: string,
  screenNumber: number
): Promise<DataResult<MenuResponse>> {
  await ensureSeeded();
  const db = getDb();
  await expireStalePendingOrders(db);

  const cfg = await loadSettingsRow(db);
  if (theatreSlug !== cfg.slug) {
    return {
      ok: false,
      error: "INVALID_QR",
      message: "This QR code does not match an active theatre.",
    };
  }

  const [screenRow] = await db
    .select()
    .from(screens)
    .where(eq(screens.screenNumber, screenNumber));
  if (!screenRow) {
    return {
      ok: false,
      error: "INVALID_QR",
      message: "This QR code does not match an active screen.",
    };
  }

  const showRows = await db
    .select()
    .from(shows)
    .where(eq(shows.screenNumber, screenNumber));

  const screen = resolveScreenState(screenRow, showRows.map(toShowSlot), cfg);

  if (!screen.orderingOpen) {
    return {
      ok: false,
      error: "ORDERING_CLOSED",
      message: "Snack ordering is closed for this show.",
    };
  }

  const itemRows = await db
    .select()
    .from(menuItems)
    .where(eq(menuItems.archived, false))
    .orderBy(asc(menuItems.name));

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const topSoldRows = await db
    .select({
      itemId: orderItems.itemId,
      qty: sql<number>`COALESCE(SUM(${orderItems.quantity}), 0)::int`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(
      and(
        inArray(orders.status, [
          "paid",
          "accepted",
          "preparing",
          "packing",
          "ready",
          "collected",
        ]),
        gte(orders.createdAt, sevenDaysAgo)
      )
    )
    .groupBy(orderItems.itemId)
    .catch((err) => {
      console.warn("[getMenu] topSoldRows fallback:", err);
      return [] as Array<{ itemId: string; qty: number }>;
    });

  const items = itemRows.map(toMenuItem);
  const featuredCombo = items.find((i) => i.isCombo && i.inStock) ?? null;

  const soldCounts = new Map<string, number>();
  for (const row of topSoldRows) {
    soldCounts.set(row.itemId, row.qty);
  }

  const topPickIds = items
    .filter((i) => i.inStock)
    .sort((a, b) => (soldCounts.get(b.id) ?? 0) - (soldCounts.get(a.id) ?? 0))
    .slice(0, 5)
    .map((i) => i.id);

  return {
    ok: true,
    data: {
      screen,
      items,
      featuredCombo,
      topPickIds,
      categories: normalizeMenuCategories(cfg.menuCategories),
    },
  };
}

export async function createOrder(
  rawInput: CreateOrderInput
): Promise<DataResult<Order>> {
  await ensureSeeded();
  const parsed = CreateOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: "PAYMENT_FAILED",
      message: parsed.error.issues[0]?.message ?? "Invalid order request.",
    };
  }

  const input = parsed.data;
  const db = getDb();

  try {
    const createdOrder = await db.transaction(async (tx) => {
      await expireStalePendingOrders(tx as unknown as DbExecutor, true);

      const cfg = await loadSettingsRow(tx as unknown as DbExecutor);
      if (input.theatreSlug !== cfg.slug) {
        throw new DomainRejectionError(
          "INVALID_QR",
          "This QR code does not match an active theatre."
        );
      }

      const [existingRow] = await tx
        .select()
        .from(orders)
        .where(eq(orders.idempotencyKey, input.idempotencyKey));
      if (existingRow) {
        if (existingRow.status === "cancelled") {
          // Release the idempotency key on dead/cancelled orders so a cart retry creates a fresh order.
          await tx
            .update(orders)
            .set({
              idempotencyKey: `${existingRow.idempotencyKey}#cancelled#${existingRow.id}`,
            })
            .where(eq(orders.id, existingRow.id));
        } else {
          const hydrated = await hydrateOrders(
            tx as unknown as DbExecutor,
            [existingRow],
            cfg
          );
          return hydrated[0];
        }
      }

      const [screenRow] = await tx
        .select()
        .from(screens)
        .where(eq(screens.screenNumber, input.screenNumber));
      if (!screenRow) {
        throw new DomainRejectionError(
          "INVALID_QR",
          "This QR code does not match an active screen."
        );
      }

      const showRows = await tx
        .select()
        .from(shows)
        .where(eq(shows.screenNumber, input.screenNumber));
      const resolvedScreen = resolveScreenState(
        screenRow,
        showRows.map(toShowSlot),
        cfg
      );
      if (!resolvedScreen.orderingOpen) {
        throw new DomainRejectionError(
          "ORDERING_CLOSED",
          "Ordering has closed for this show."
        );
      }

      const [{ activePendingCount }] = await tx
        .select({ activePendingCount: sql<number>`count(*)::int` })
        .from(orders)
        .where(
          and(
            eq(orders.phone, input.phone),
            eq(orders.status, "pending_payment")
          )
        );
      if (activePendingCount >= 4) {
        throw new DomainRejectionError(
          "PAYMENT_PENDING",
          "You already have unpaid orders awaiting payment. Complete or wait for them to expire before placing another."
        );
      }

      const now = new Date();
      const unavailableIds: string[] = [];
      const lineItems: OrderLineItem[] = [];

      // Sort by itemId to guarantee consistent row-lock ordering and avoid 40P01 deadlocks.
      const sortedItems = [...input.items].sort((a, b) =>
        a.itemId.localeCompare(b.itemId)
      );
      for (const requested of sortedItems) {
        const [decremented] = await tx
          .update(menuItems)
          .set({
            stockQty: sql`${menuItems.stockQty} - ${requested.quantity}`,
            inStock: sql`(${menuItems.stockQty} - ${requested.quantity}) > 0`,
            updatedAt: now,
          })
          .where(
            and(
              eq(menuItems.id, requested.itemId),
              eq(menuItems.inStock, true),
              gte(menuItems.stockQty, requested.quantity)
            )
          )
          .returning();

        if (!decremented) {
          unavailableIds.push(requested.itemId);
        } else {
          const cleanVariant = requested.variant?.trim();
          lineItems.push({
            itemId: decremented.id,
            name: cleanVariant
              ? `${decremented.name} (${cleanVariant})`
              : decremented.name,
            quantity: requested.quantity,
            unitPricePaise: decremented.pricePaise,
            lineTotalPaise: decremented.pricePaise * requested.quantity,
          });
        }
      }

      if (unavailableIds.length > 0) {
        throw new SoldOutRollbackError(unavailableIds);
      }

      // Exact integer-paise calculation (taxRateBps: 500 = 5.00%)
      const subtotalPaise = lineItems.reduce(
        (sum, l) => sum + l.lineTotalPaise,
        0
      );
      const taxPaise = Math.round((subtotalPaise * cfg.taxRateBps) / 10000);
      const platformFeePaise = Math.round(
        (subtotalPaise * (cfg.platformFeeBps ?? 0)) / 10000
      );
      const totalPaise = subtotalPaise + taxPaise + platformFeePaise;

      const activeShowRow = resolvedScreen.activeShowId
        ? showRows.find((s) => s.id === resolvedScreen.activeShowId)
        : undefined;
      const activeSpan = activeShowRow
        ? normalizeShowSpan(
            activeShowRow.startTime,
            activeShowRow.intervalStartTime,
            activeShowRow.intervalEndTime,
            activeShowRow.endTime
          )
        : null;
      const nowMs = now.getTime();
      const isYesterdaySpan =
        activeSpan !== null &&
        !(nowMs >= activeSpan.startMs && nowMs <= activeSpan.endMs) &&
        nowMs >= activeSpan.startMs - DAY_MS &&
        nowMs <= activeSpan.endMs - DAY_MS;
      const tokenAnchorDate = isYesterdaySpan
        ? new Date(nowMs - DAY_MS)
        : now;
      const todayYmd = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
      }).format(tokenAnchorDate);
      const tokenScope = `${todayYmd}#${resolvedScreen.activeShowId ?? resolvedScreen.screenNumber}`;
      const rawPrefix =
        cfg.screenTokenPrefixes?.[resolvedScreen.screenNumber] ??
        defaultTokenPrefixForScreen(resolvedScreen.screenNumber);
      const prefix =
        rawPrefix.trim().toUpperCase() ||
        defaultTokenPrefixForScreen(resolvedScreen.screenNumber);

      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${tokenScope}))`);

      const [{ existingCount }] = await tx
        .select({ existingCount: sql<number>`count(*)::int` })
        .from(orders)
        .where(eq(orders.tokenScope, tokenScope));

      const orderId = createPublicOrderId();
      const expiresAt = new Date(
        now.getTime() + (cfg.paymentHoldMinutes || 5) * 60_000
      );

      let insertedOrder: typeof orders.$inferSelect | null = null;
      for (let attempt = 0; attempt < 6; attempt++) {
        const seq = existingCount + 1 + attempt;
        const candidateToken = `${prefix}-${String(seq).padStart(3, "0")}`;
        try {
          // Nested tx creates a PostgreSQL SAVEPOINT so 23505 doesn't abort the outer transaction.
          const row = await tx.transaction(async (sp) => {
            const [created] = await sp
              .insert(orders)
              .values({
                id: orderId,
                idempotencyKey: input.idempotencyKey,
                token: candidateToken,
                tokenScope,
                screenNumber: resolvedScreen.screenNumber,
                movieName: resolvedScreen.movieName,
                showId: resolvedScreen.activeShowId ?? null,
                customerName: input.customerName?.trim() || "Guest",
                seatNumber: input.seatNumber.toUpperCase(),
                phone: input.phone,
                pickupTiming: input.pickupTiming,
                status: "pending_payment",
                subtotalPaise,
                taxPaise,
                platformFeePaise,
                totalPaise,
                taxRateBps: cfg.taxRateBps,
                gstNumber: cfg.gstNumber,
                createdAt: now,
                updatedAt: now,
                expiresAt,
              })
              .returning();
            return created;
          });
          insertedOrder = row ?? null;
          break;
        } catch (err: unknown) {
          const pgErr = err as { code?: string };
          if (pgErr?.code === "23505") {
            const [dupRow] = await tx
              .select()
              .from(orders)
              .where(eq(orders.idempotencyKey, input.idempotencyKey));
            if (dupRow) {
              const hydrated = await hydrateOrders(
                tx as unknown as DbExecutor,
                [dupRow],
                cfg
              );
              return hydrated[0];
            }
            if (attempt < 5) {
              continue;
            }
          }
          throw err;
        }
      }

      if (!insertedOrder) {
        throw new Error("Could not allocate unique pickup token.");
      }

      await tx.insert(orderItems).values(
        lineItems.map((line) => ({
          orderId: insertedOrder.id,
          itemId: line.itemId,
          name: line.name,
          unitPricePaise: line.unitPricePaise,
          quantity: line.quantity,
          lineTotalPaise: line.lineTotalPaise,
        }))
      );

      await appendAudit(
        tx as unknown as DbExecutor,
        "customer",
        "order_created",
        "order",
        insertedOrder.id,
        null,
        {
          token: insertedOrder.token,
          totalPaise,
          status: "pending_payment",
        }
      );

      const hydrated = await hydrateOrders(
        tx as unknown as DbExecutor,
        [insertedOrder],
        cfg
      );
      return hydrated[0];
    });

    return { ok: true, data: createdOrder };
  } catch (err) {
    if (err instanceof SoldOutRollbackError) {
      return {
        ok: false,
        error: "SOLD_OUT",
        message: "One or more items in your cart just sold out.",
        unavailableItemIds: err.unavailableItemIds,
      };
    }
    if (err instanceof DomainRejectionError) {
      return {
        ok: false,
        error: err.code,
        message: err.message,
      };
    }
    throw err;
  }
}

export async function getOrder(orderId: string): Promise<Order | null> {
  await ensureSeeded();
  const db = getDb();
  const [cfg, [row]] = await Promise.all([
    loadSettingsRow(db),
    db.select().from(orders).where(eq(orders.id, orderId)),
  ]);
  if (!row) return null;
  const [hydrated] = await hydrateOrders(db, [row], cfg);
  return hydrated ?? null;
}

export async function listOrders(status?: OrderStatus): Promise<Order[]> {
  await ensureSeeded();
  const db = getDb();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [cfg, rows] = await Promise.all([
    loadSettingsRow(db),
    status
      ? db
          .select()
          .from(orders)
          .where(and(eq(orders.status, status), gte(orders.createdAt, thirtyDaysAgo)))
          .orderBy(desc(orders.createdAt))
          .limit(5000)
      : db
          .select()
          .from(orders)
          .where(gte(orders.createdAt, thirtyDaysAgo))
          .orderBy(desc(orders.createdAt))
          .limit(5000),
  ]);
  return hydrateOrders(db, rows, cfg);
}

export async function listActiveStaffOrders(): Promise<Order[]> {
  await ensureSeeded();
  const db = getDb();
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const todayStartUtc = new Date(
    Date.UTC(
      istNow.getUTCFullYear(),
      istNow.getUTCMonth(),
      istNow.getUTCDate(),
      0,
      0,
      0,
      0
    ) - IST_OFFSET_MS
  );
  const [cfg, rows] = await Promise.all([
    loadSettingsRow(db),
    db
      .select()
      .from(orders)
      .where(
        or(
          inArray(orders.status, [
            "paid",
            "accepted",
            "preparing",
            "packing",
            "ready",
          ]),
          and(
            eq(orders.status, "collected"),
            gte(orders.createdAt, todayStartUtc)
          )
        )
      )
      .orderBy(desc(orders.createdAt))
      .limit(1000),
  ]);
  return hydrateOrders(db, rows, cfg);
}

export async function listCurrentShowOrders(): Promise<Order[]> {
  await ensureSeeded();
  const db = getDb();
  const recentCutoff = new Date(Date.now() - 36 * 60 * 60 * 1000);
  const [cfg, screenRows, showRows, orderRows] = await Promise.all([
    loadSettingsRow(db),
    db.select().from(screens),
    db.select().from(shows),
    db
      .select()
      .from(orders)
      .where(
        and(
          gte(orders.createdAt, recentCutoff),
          inArray(orders.status, [
            "paid",
            "accepted",
            "preparing",
            "packing",
            "ready",
            "collected",
          ])
        )
      )
      .orderBy(desc(orders.createdAt)),
  ]);

  const allShows = showRows.map(toShowSlot);
  const currentScreenMap = new Map<number, ScreenInfo>();
  for (const sr of screenRows) {
    const resolved = resolveScreenState(sr, allShows, cfg);
    if (resolved.showStatus !== "none") {
      currentScreenMap.set(resolved.screenNumber, resolved);
    }
  }

  const matching = orderRows.filter((o) => {
    const active = currentScreenMap.get(o.screenNumber);
    if (!active) return false;
    if (o.showId && active.activeShowId) {
      return o.showId === active.activeShowId;
    }
    return o.movieName === active.movieName;
  });
  return hydrateOrders(db, matching, cfg);
}

export async function findOrdersByPhone(phoneQuery: string): Promise<Order[]> {
  const digits = phoneQuery.replace(/\D/g, "");
  if (digits.length < 10) return [];
  const last10 = digits.slice(-10);
  const current = await listCurrentShowOrders();
  return current.filter((o) => o.phone.replace(/\D/g, "").slice(-10) === last10);
}

export async function updateOrderStatus(
  orderId: string,
  status?: OrderStatus,
  refundRequested?: boolean,
  contactPatch?: { seatNumber?: string; phone?: string }
): Promise<Order | null> {
  await ensureSeeded();
  const db = getDb();

  return db.transaction(async (tx) => {
    const cfg = await loadSettingsRow(tx as unknown as DbExecutor);
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update");
    if (!existing) return null;

    const currentStatus = existing.status as OrderStatus;
    const now = new Date();
    let nextStatus = currentStatus;

    if (status) {
      if (status === currentStatus) {
        // Idempotent double-tap handling
        const [hydrated] = await hydrateOrders(
          tx as unknown as DbExecutor,
          [existing],
          cfg
        );
        return hydrated ?? null;
      }
      const allowed = VALID_TRANSITIONS[currentStatus] ?? [];
      const isLatePaidRefund =
        currentStatus === "cancelled" &&
        status === "refunded" &&
        Boolean(existing.razorpayPaymentId);
      if (!allowed.includes(status) && !isLatePaidRefund) {
        return null;
      }
      nextStatus = status;
    }

    const nextRefundRequested =
      typeof refundRequested === "boolean"
        ? refundRequested
        : nextStatus === "collected" || nextStatus === "refunded"
          ? false
          : existing.refundRequested;

    const nextUpiRef =
      nextStatus === "paid" && !existing.upiRef
        ? String(Math.floor(400000000000 + Math.random() * 99999999999))
        : existing.upiRef;

    const nextPaidAt =
      existing.paidAt ?? (nextStatus === "paid" ? now : null);
    const nextReadyAt =
      existing.readyAt ??
      (nextStatus === "ready" || (nextStatus === "collected" && existing.paidAt)
        ? now
        : null);

    const nextSeat =
      typeof contactPatch?.seatNumber === "string" &&
      contactPatch.seatNumber.trim()
        ? contactPatch.seatNumber.trim().toUpperCase()
        : existing.seatNumber;
    const nextPhone =
      typeof contactPatch?.phone === "string" && contactPatch.phone.trim()
        ? contactPatch.phone.trim()
        : existing.phone;

    const [updated] = await tx
      .update(orders)
      .set({
        status: nextStatus,
        refundRequested: nextRefundRequested,
        seatNumber: nextSeat,
        phone: nextPhone,
        upiRef: nextUpiRef,
        paidAt: nextPaidAt,
        readyAt: nextReadyAt,
        updatedAt: now,
      })
      .where(eq(orders.id, orderId))
      .returning();

    if (currentStatus === "pending_payment" && nextStatus === "cancelled") {
      const lines = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));
      for (const line of lines) {
        await tx
          .update(menuItems)
          .set({
            stockQty: sql`${menuItems.stockQty} + ${line.quantity}`,
            inStock: true,
            updatedAt: now,
          })
          .where(eq(menuItems.id, line.itemId));
      }
    }

    await appendAudit(
      tx as unknown as DbExecutor,
      nextStatus === "refunded" ? "admin" : "staff",
      "order_updated",
      "order",
      orderId,
      {
        status: currentStatus,
        refundRequested: existing.refundRequested,
        seatNumber: existing.seatNumber,
        phone: existing.phone,
      },
      {
        status: nextStatus,
        refundRequested: nextRefundRequested,
        seatNumber: nextSeat,
        phone: nextPhone,
      }
    );

    const [hydrated] = await hydrateOrders(
      tx as unknown as DbExecutor,
      [updated],
      cfg
    );
    return hydrated ?? null;
  });
}

export async function getOrdersLastUpdatedMs(): Promise<number> {
  await ensureSeeded();
  const db = getDb();
  const [row] = await db
    .select({ latest: max(orders.updatedAt) })
    .from(orders);
  return row?.latest ? row.latest.getTime() : 0;
}

export async function getOwnerLastUpdatedMs(): Promise<number> {
  await ensureSeeded();
  const db = getDb();
  const [[ordRow], [scrRow], [cfgRow]] = await Promise.all([
    db.select({ latest: max(orders.updatedAt) }).from(orders),
    db.select({ latest: max(screens.updatedAt) }).from(screens),
    db.select({ latest: max(settings.updatedAt) }).from(settings),
  ]);
  return Math.max(
    ordRow?.latest ? ordRow.latest.getTime() : 0,
    scrRow?.latest ? scrRow.latest.getTime() : 0,
    cfgRow?.latest ? cfgRow.latest.getTime() : 0
  );
}

export async function listAllMenuItems(): Promise<MenuItem[]> {
  await ensureSeeded();
  const db = getDb();
  const rows = await db
    .select()
    .from(menuItems)
    .where(eq(menuItems.archived, false))
    .orderBy(asc(menuItems.name));
  return rows.map(toMenuItem);
}

export async function setMenuItemStock(
  itemId: string,
  inStock: boolean,
  stockQty?: number,
  stockDelta?: number
): Promise<MenuItem | null> {
  await ensureSeeded();
  const db = getDb();
  const [existing] = await db
    .select()
    .from(menuItems)
    .where(eq(menuItems.id, itemId));
  if (!existing) return null;

  let updated: typeof menuItems.$inferSelect;
  if (typeof stockDelta === "number" && stockDelta !== 0) {
    const [row] = await db
      .update(menuItems)
      .set({
        stockQty: sql`GREATEST(0, ${menuItems.stockQty} + ${stockDelta})`,
        inStock: sql`GREATEST(0, ${menuItems.stockQty} + ${stockDelta}) > 0`,
        updatedAt: new Date(),
      })
      .where(eq(menuItems.id, itemId))
      .returning();
    updated = row;
  } else {
    const nextQty =
      typeof stockQty === "number"
        ? Math.max(0, stockQty)
        : inStock
          ? existing.stockQty === 0
            ? 10
            : existing.stockQty
          : 0;
    const nextInStock = typeof stockQty === "number" ? nextQty > 0 : inStock;

    const [row] = await db
      .update(menuItems)
      .set({ stockQty: nextQty, inStock: nextInStock, updatedAt: new Date() })
      .where(eq(menuItems.id, itemId))
      .returning();
    updated = row;
  }

  await appendAudit(
    db,
    "staff",
    "menu_stock_updated",
    "menu_item",
    itemId,
    { stockQty: existing.stockQty, inStock: existing.inStock },
    { stockQty: updated.stockQty, inStock: updated.inStock }
  );

  return toMenuItem(updated);
}

export async function addMenuItem(input: {
  name: string;
  category: MenuCategory;
  pricePaise: number;
  stockQty: number;
  description?: string;
  isFeatured?: boolean;
  savingsPaise?: number;
  isVeg?: boolean;
  icon?: MenuItemIcon;
  imageUrl?: string | null;
}): Promise<MenuItem> {
  await ensureSeeded();
  const db = getDb();
  const iconMap: Record<MenuCategory, MenuItem["icon"]> = {
    popcorn: "popcorn",
    drinks: "cola",
    snacks: "samosa",
    combos: "combo",
  };
  const qty = Math.max(0, input.stockQty);
  const id = `itm_${Date.now().toString(36)}`;
  const cleanImageUrl =
    typeof input.imageUrl === "string" && input.imageUrl.trim()
      ? input.imageUrl.trim()
      : null;
  const [inserted] = await db
    .insert(menuItems)
    .values({
      id,
      name: input.name,
      category: input.category,
      pricePaise: input.pricePaise,
      description: input.description ?? "",
      icon: input.icon ?? iconMap[input.category] ?? "nachos",
      imageUrl: cleanImageUrl,
      stockQty: qty,
      inStock: qty > 0,
      isVeg: input.isVeg ?? true,
      isCombo: input.category === "combos",
      isFeatured: input.isFeatured ?? input.category === "combos",
      savingsPaise: input.savingsPaise ?? null,
    })
    .returning();

  await appendAudit(db, "admin", "menu_item_added", "menu_item", id, null, {
    name: inserted.name,
    pricePaise: inserted.pricePaise,
    stockQty: inserted.stockQty,
  });

  return toMenuItem(inserted);
}

export async function updateMenuItem(
  itemId: string,
  patch: Partial<
    Pick<
      MenuItem,
      | "name"
      | "category"
      | "pricePaise"
      | "stockQty"
      | "description"
      | "isFeatured"
      | "savingsPaise"
      | "isVeg"
      | "icon"
    >
  > & { imageUrl?: string | null }
): Promise<MenuItem | null> {
  await ensureSeeded();
  const db = getDb();
  const [existing] = await db
    .select()
    .from(menuItems)
    .where(eq(menuItems.id, itemId));
  if (!existing) return null;

  const nextQty =
    typeof patch.stockQty === "number"
      ? Math.max(0, patch.stockQty)
      : existing.stockQty;
  const nextInStock =
    typeof patch.stockQty === "number" ? nextQty > 0 : existing.inStock;

  const [updated] = await db
    .update(menuItems)
    .set({
      name:
        typeof patch.name === "string" && patch.name.trim()
          ? patch.name.trim()
          : existing.name,
      category: patch.category ?? existing.category,
      isCombo: patch.category ? patch.category === "combos" : existing.isCombo,
      pricePaise:
        typeof patch.pricePaise === "number" && patch.pricePaise >= 100
          ? patch.pricePaise
          : existing.pricePaise,
      stockQty: nextQty,
      inStock: nextInStock,
      description:
        typeof patch.description === "string"
          ? patch.description.trim()
          : existing.description,
      isFeatured:
        typeof patch.isFeatured === "boolean"
          ? patch.isFeatured
          : existing.isFeatured,
      isVeg:
        typeof patch.isVeg === "boolean" ? patch.isVeg : existing.isVeg,
      icon: patch.icon ?? existing.icon,
      imageUrl:
        patch.imageUrl === null || patch.imageUrl === ""
          ? null
          : typeof patch.imageUrl === "string"
            ? patch.imageUrl.trim()
            : existing.imageUrl,
      savingsPaise:
        typeof patch.savingsPaise === "number"
          ? patch.savingsPaise > 0
            ? patch.savingsPaise
            : null
          : existing.savingsPaise,
      updatedAt: new Date(),
    })
    .where(eq(menuItems.id, itemId))
    .returning();

  await appendAudit(
    db,
    "admin",
    "menu_item_updated",
    "menu_item",
    itemId,
    { name: existing.name, pricePaise: existing.pricePaise, stockQty: existing.stockQty },
    { name: updated.name, pricePaise: updated.pricePaise, stockQty: updated.stockQty }
  );

  return toMenuItem(updated);
}

export async function archiveMenuItem(itemId: string): Promise<boolean> {
  await ensureSeeded();
  const db = getDb();
  const [existing] = await db
    .select()
    .from(menuItems)
    .where(and(eq(menuItems.id, itemId), eq(menuItems.archived, false)));
  if (!existing) return false;

  await db
    .update(menuItems)
    .set({
      archived: true,
      inStock: false,
      updatedAt: new Date(),
    })
    .where(eq(menuItems.id, itemId));

  await appendAudit(
    db,
    "admin",
    "menu_item_archived",
    "menu_item",
    itemId,
    { name: existing.name, category: existing.category },
    { archived: true }
  );

  return true;
}

export async function clearAllOrdersForLaunch(): Promise<{
  deletedOrders: number;
}> {
  await ensureSeeded();
  const db = getDb();

  return db.transaction(async (tx) => {
    await tx.delete(orderItems);
    const deleted = await tx.delete(orders).returning({ id: orders.id });

    await appendAudit(
      tx as unknown as DbExecutor,
      "admin",
      "orders_reset",
      "orders",
      "all",
      { count: deleted.length },
      { count: 0 }
    );

    return { deletedOrders: deleted.length };
  });
}

export async function listScreens(): Promise<ScreenInfo[]> {
  await ensureSeeded();
  const db = getDb();
  const [cfg, screenRows, showRows] = await Promise.all([
    loadSettingsRow(db),
    db.select().from(screens).orderBy(asc(screens.screenNumber)),
    db.select().from(shows),
  ]);
  const allShows = showRows.map(toShowSlot);
  return screenRows.map((s) => resolveScreenState(s, allShows, cfg));
}

export async function addScreen(input: {
  screenNumber?: number;
  movieName: string;
  showTime: string;
  intervalTime: string;
  autoSchedule?: boolean;
}): Promise<ScreenInfo | null> {
  await ensureSeeded();
  const db = getDb();
  const existingScreens = await db.select().from(screens);
  const nextNumber =
    input.screenNumber ??
    existingScreens.reduce((maxN, s) => Math.max(maxN, s.screenNumber), 0) + 1;

  if (existingScreens.some((s) => s.screenNumber === nextNumber)) {
    return null;
  }

  const [inserted] = await db
    .insert(screens)
    .values({
      screenNumber: nextNumber,
      autoSchedule: input.autoSchedule ?? true,
      orderingOpen: true,
    })
    .returning();

  const cfg = await loadSettingsRow(db);
  const nextPrefixes = { ...(cfg.screenTokenPrefixes ?? {}) };
  if (!nextPrefixes[nextNumber]) {
    nextPrefixes[nextNumber] = defaultTokenPrefixForScreen(nextNumber);
  }
  await db
    .update(settings)
    .set({
      screenCount: existingScreens.length + 1,
      screenTokenPrefixes: nextPrefixes,
      updatedAt: new Date(),
    })
    .where(eq(settings.id, 1));

  const showRows = await db
    .select()
    .from(shows)
    .where(eq(shows.screenNumber, nextNumber));
  return resolveScreenState(inserted, showRows.map(toShowSlot), cfg);
}

export async function updateScreen(
  screenNumber: number,
  patch: Partial<
    Pick<
      ScreenInfo,
      | "movieName"
      | "showTime"
      | "intervalTime"
      | "autoSchedule"
      | "intervalInMinutes"
      | "orderingOpen"
    >
  >
): Promise<ScreenInfo | null> {
  await ensureSeeded();
  const db = getDb();
  const [existing] = await db
    .select()
    .from(screens)
    .where(eq(screens.screenNumber, screenNumber));
  if (!existing) return null;

  const [updated] = await db
    .update(screens)
    .set({
      autoSchedule:
        typeof patch.autoSchedule === "boolean"
          ? patch.autoSchedule
          : existing.autoSchedule,
      orderingOpen:
        typeof patch.orderingOpen === "boolean"
          ? patch.orderingOpen
          : existing.orderingOpen,
      updatedAt: new Date(),
    })
    .where(eq(screens.screenNumber, screenNumber))
    .returning();

  const [cfg, showRows] = await Promise.all([
    loadSettingsRow(db),
    db.select().from(shows).where(eq(shows.screenNumber, screenNumber)),
  ]);
  return resolveScreenState(updated, showRows.map(toShowSlot), cfg);
}

export async function listShows(): Promise<ShowSlot[]> {
  await ensureSeeded();
  const db = getDb();
  const rows = await db.select().from(shows);
  return rows.map(toShowSlot).sort((a, b) => {
    if (a.screenNumber !== b.screenNumber) return a.screenNumber - b.screenNumber;
    return (parseTodayTimeMs(a.startTime) ?? 0) - (parseTodayTimeMs(b.startTime) ?? 0);
  });
}

export async function addShow(input: {
  screenNumber: number;
  movieName: string;
  startTime: string;
  intervalStartTime: string;
  intervalEndTime: string;
  endTime: string;
}): Promise<{ ok: true; show: ShowSlot } | { ok: false; error: string }> {
  await ensureSeeded();
  const db = getDb();
  const [screenExists] = await db
    .select()
    .from(screens)
    .where(eq(screens.screenNumber, input.screenNumber));
  if (!screenExists) {
    return { ok: false, error: `Screen ${input.screenNumber} does not exist.` };
  }

  const span = normalizeShowSpan(
    input.startTime,
    input.intervalStartTime,
    input.intervalEndTime,
    input.endTime
  );
  if (!span) {
    return {
      ok: false,
      error: "Use valid times like 10:00 AM or 2:30 PM.",
    };
  }
  const { startMs, intStartMs, intEndMs, endMs } = span;
  if (
    startMs >= intStartMs ||
    intStartMs > intEndMs ||
    intEndMs >= endMs ||
    endMs - startMs > 8 * 60 * 60 * 1000
  ) {
    return {
      ok: false,
      error:
        "Times must be in order (under 8 hours): Start < Interval Start <= Interval End < Show End.",
    };
  }

  const existingShows = await db
    .select()
    .from(shows)
    .where(eq(shows.screenNumber, input.screenNumber));
  const overlaps = existingShows.some((s) => {
    const existingSpan = normalizeShowSpan(
      s.startTime,
      s.intervalStartTime,
      s.intervalEndTime,
      s.endTime
    );
    if (!existingSpan) return false;
    return startMs < existingSpan.endMs && endMs > existingSpan.startMs;
  });
  if (overlaps) {
    return {
      ok: false,
      error: `Screen ${input.screenNumber} already has an overlapping show in that time window.`,
    };
  }

  const id = `shw_${Date.now().toString(36)}`;
  const [inserted] = await db
    .insert(shows)
    .values({
      id,
      screenNumber: input.screenNumber,
      movieName: input.movieName.trim(),
      startTime: input.startTime.trim(),
      intervalStartTime: input.intervalStartTime.trim(),
      intervalEndTime: input.intervalEndTime.trim(),
      endTime: input.endTime.trim(),
      paused: false,
    })
    .returning();

  await appendAudit(db, "admin", "show_added", "show", id, null, {
    screenNumber: inserted.screenNumber,
    movieName: inserted.movieName,
    startTime: inserted.startTime,
  });

  return { ok: true, show: toShowSlot(inserted) };
}

export async function updateShow(
  showId: string,
  patch: Partial<Omit<ShowSlot, "id" | "screenNumber">>
): Promise<
  | { ok: true; show: ShowSlot }
  | { ok: false; status: 400 | 404 | 409; error: string }
> {
  await ensureSeeded();
  const db = getDb();
  const [existing] = await db.select().from(shows).where(eq(shows.id, showId));
  if (!existing) {
    return { ok: false, status: 404, error: "Show not found" };
  }

  const nextStart =
    typeof patch.startTime === "string"
      ? patch.startTime.trim()
      : existing.startTime;
  const nextIntStart =
    typeof patch.intervalStartTime === "string"
      ? patch.intervalStartTime.trim()
      : existing.intervalStartTime;
  const nextIntEnd =
    typeof patch.intervalEndTime === "string"
      ? patch.intervalEndTime.trim()
      : existing.intervalEndTime;
  const nextEnd =
    typeof patch.endTime === "string" ? patch.endTime.trim() : existing.endTime;

  const span = normalizeShowSpan(nextStart, nextIntStart, nextIntEnd, nextEnd);
  if (!span) {
    return {
      ok: false,
      status: 400,
      error: "Use valid times like 10:00 AM or 2:30 PM.",
    };
  }
  if (
    span.startMs >= span.intStartMs ||
    span.intStartMs > span.intEndMs ||
    span.intEndMs >= span.endMs ||
    span.endMs - span.startMs > 8 * 60 * 60 * 1000
  ) {
    return {
      ok: false,
      status: 400,
      error:
        "Times must be in order (under 8 hours): Start < Interval Start <= Interval End < Show End.",
    };
  }

  const timeChanged =
    nextStart !== existing.startTime ||
    nextIntStart !== existing.intervalStartTime ||
    nextIntEnd !== existing.intervalEndTime ||
    nextEnd !== existing.endTime;
  if (timeChanged) {
    const otherShows = await db
      .select()
      .from(shows)
      .where(eq(shows.screenNumber, existing.screenNumber));
    const overlaps = otherShows.some((s) => {
      if (s.id === showId) return false;
      const otherSpan = normalizeShowSpan(
        s.startTime,
        s.intervalStartTime,
        s.intervalEndTime,
        s.endTime
      );
      if (!otherSpan) return false;
      return span.startMs < otherSpan.endMs && span.endMs > otherSpan.startMs;
    });
    if (overlaps) {
      return {
        ok: false,
        status: 409,
        error: `Screen ${existing.screenNumber} already has an overlapping show in that time window.`,
      };
    }
  }

  const [updated] = await db
    .update(shows)
    .set({
      movieName:
        typeof patch.movieName === "string" && patch.movieName.trim()
          ? patch.movieName.trim()
          : existing.movieName,
      startTime: nextStart,
      intervalStartTime: nextIntStart,
      intervalEndTime: nextIntEnd,
      endTime: nextEnd,
      paused:
        typeof patch.paused === "boolean" ? patch.paused : existing.paused,
    })
    .where(eq(shows.id, showId))
    .returning();

  await appendAudit(db, "admin", "show_updated", "show", showId, null, {
    screenNumber: updated.screenNumber,
    movieName: updated.movieName,
    startTime: updated.startTime,
    endTime: updated.endTime,
    paused: updated.paused,
  });

  return { ok: true, show: toShowSlot(updated) };
}

export async function deleteShow(
  showId: string
): Promise<{ ok: true } | { ok: false; status: 404 | 409; error: string }> {
  await ensureSeeded();
  const db = getDb();
  const [activeOrder] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.showId, showId),
        inArray(orders.status, ["paid", "accepted", "preparing", "packing", "ready"])
      )
    )
    .limit(1);
  if (activeOrder) {
    return {
      ok: false,
      status: 409,
      error: "Cannot delete a show while active orders are in progress.",
    };
  }
  const [deleted] = await db
    .delete(shows)
    .where(eq(shows.id, showId))
    .returning({ id: shows.id });
  if (!deleted) return { ok: false, status: 404, error: "Show not found" };
  await appendAudit(db, "admin", "show_deleted", "show", showId, null, null);
  return { ok: true };
}

export async function getSettings(): Promise<TheatreSettings> {
  await ensureSeeded();
  const db = getDb();
  const [cfg, screenRows] = await Promise.all([
    loadSettingsRow(db),
    db.select().from(screens).orderBy(asc(screens.screenNumber)),
  ]);
  return toTheatreSettings(cfg, screenRows);
}

export async function updateSettings(
  patch: Partial<Omit<TheatreSettings, "slug">>
): Promise<TheatreSettings> {
  await ensureSeeded();
  const db = getDb();
  const cfg = await loadSettingsRow(db);

  const nextPrefixes: Record<number, string> = {
    ...(cfg.screenTokenPrefixes ?? {}),
  };

  if (typeof patch.screenCount === "number" && patch.screenCount >= 1) {
    const target = Math.min(20, Math.max(1, Math.round(patch.screenCount)));
    let currentScreens = await db
      .select()
      .from(screens)
      .orderBy(asc(screens.screenNumber));

    while (currentScreens.length < target) {
      const nextNum =
        currentScreens.reduce((m, s) => Math.max(m, s.screenNumber), 0) + 1;
      const [added] = await db
        .insert(screens)
        .values({ screenNumber: nextNum, autoSchedule: true, orderingOpen: true })
        .returning();
      currentScreens.push(added);
      if (!nextPrefixes[nextNum]) {
        nextPrefixes[nextNum] = defaultTokenPrefixForScreen(nextNum);
      }
    }

    while (currentScreens.length > target) {
      const maxNum = currentScreens.reduce(
        (m, s) => Math.max(m, s.screenNumber),
        0
      );
      const activeOrders = await db
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            eq(orders.screenNumber, maxNum),
            inArray(orders.status, [
              "paid",
              "accepted",
              "preparing",
              "packing",
              "ready",
            ])
          )
        )
        .limit(1);
      if (activeOrders.length > 0) break;

      await db.delete(screens).where(eq(screens.screenNumber, maxNum));
      currentScreens = currentScreens.filter((s) => s.screenNumber !== maxNum);
    }
  }

  if (patch.screenTokenPrefixes && typeof patch.screenTokenPrefixes === "object") {
    for (const [k, v] of Object.entries(patch.screenTokenPrefixes)) {
      const num = Number.parseInt(k, 10);
      if (Number.isFinite(num) && num >= 1 && typeof v === "string" && v.trim()) {
        nextPrefixes[num] = v.trim().toUpperCase().slice(0, 3);
      }
    }
  }

  const finalScreens = await db
    .select()
    .from(screens)
    .orderBy(asc(screens.screenNumber));

  const [updated] = await db
    .update(settings)
    .set({
      name:
        typeof patch.name === "string" && patch.name.trim()
          ? patch.name.trim()
          : cfg.name,
      ownerName:
        typeof patch.ownerName === "string"
          ? patch.ownerName.trim()
          : cfg.ownerName,
      theatreAddress:
        typeof patch.theatreAddress === "string"
          ? patch.theatreAddress.trim()
          : cfg.theatreAddress,
      tagline:
        typeof patch.tagline === "string" ? patch.tagline.trim() : cfg.tagline,
      gstNumber:
        typeof patch.gstNumber === "string"
          ? patch.gstNumber.trim().toUpperCase()
          : cfg.gstNumber,
      fssaiNumber:
        typeof patch.fssaiNumber === "string"
          ? patch.fssaiNumber.trim()
          : cfg.fssaiNumber,
      taxRateBps:
        typeof patch.taxRate === "number" && patch.taxRate >= 0
          ? Math.round(patch.taxRate * 10000)
          : cfg.taxRateBps,
      platformFeeBps:
        typeof patch.platformFeeRate === "number" && patch.platformFeeRate >= 0
          ? Math.min(5000, Math.round(patch.platformFeeRate * 10000))
          : cfg.platformFeeBps,
      supportPhone:
        typeof patch.supportPhone === "string"
          ? patch.supportPhone.trim()
          : cfg.supportPhone,
      ebillFooterNote:
        typeof patch.ebillFooterNote === "string"
          ? patch.ebillFooterNote.trim()
          : cfg.ebillFooterNote,
      openBeforeShowMinutes:
        typeof patch.openBeforeShowMinutes === "number"
          ? Math.max(0, Math.min(180, Math.round(patch.openBeforeShowMinutes)))
          : cfg.openBeforeShowMinutes,
      cutoffBeforeIntervalMinutes:
        typeof patch.cutoffBeforeIntervalMinutes === "number"
          ? Math.max(0, Math.round(patch.cutoffBeforeIntervalMinutes))
          : cfg.cutoffBeforeIntervalMinutes,
      paymentHoldMinutes:
        typeof patch.paymentHoldMinutes === "number"
          ? Math.max(1, Math.round(patch.paymentHoldMinutes))
          : cfg.paymentHoldMinutes,
      lowStockThreshold:
        typeof patch.lowStockThreshold === "number"
          ? Math.max(1, Math.min(50, Math.round(patch.lowStockThreshold)))
          : cfg.lowStockThreshold,
      pauseAllOrdering:
        typeof patch.pauseAllOrdering === "boolean"
          ? patch.pauseAllOrdering
          : cfg.pauseAllOrdering,
      screenCount: finalScreens.length,
      screenTokenPrefixes: nextPrefixes,
      menuCategories: Array.isArray(patch.menuCategories)
        ? normalizeMenuCategories(patch.menuCategories)
        : normalizeMenuCategories(cfg.menuCategories),
      staffPin:
        typeof patch.staffPin === "string" && /^[0-9]{4}$/.test(patch.staffPin)
          ? patch.staffPin
          : cfg.staffPin,
      updatedAt: new Date(),
    })
    .where(eq(settings.id, 1))
    .returning();

  await appendAudit(
    db,
    "admin",
    "settings_updated",
    "settings",
    "1",
    { name: cfg.name, taxRateBps: cfg.taxRateBps, pauseAllOrdering: cfg.pauseAllOrdering },
    {
      name: updated.name,
      taxRateBps: updated.taxRateBps,
      pauseAllOrdering: updated.pauseAllOrdering,
    }
  );

  return toTheatreSettings(updated, finalScreens);
}

export async function getOrderPaymentMeta(orderId: string): Promise<{
  id: string;
  status: OrderStatus;
  totalPaise: number;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
} | null> {
  await ensureSeeded();
  const db = getDb();
  await expireStalePendingOrders(db);
  const [row] = await db
    .select({
      id: orders.id,
      status: orders.status,
      totalPaise: orders.totalPaise,
      razorpayOrderId: orders.razorpayOrderId,
      razorpayPaymentId: orders.razorpayPaymentId,
    })
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!row) return null;
  return { ...row, status: row.status as OrderStatus };
}

export async function attachRazorpayOrderId(
  orderId: string,
  razorpayOrderId: string
): Promise<string> {
  await ensureSeeded();
  const db = getDb();
  const [updated] = await db
    .update(orders)
    .set({ razorpayOrderId, updatedAt: new Date() })
    .where(and(eq(orders.id, orderId), sql`${orders.razorpayOrderId} IS NULL`))
    .returning({ razorpayOrderId: orders.razorpayOrderId });
  if (updated?.razorpayOrderId) {
    return updated.razorpayOrderId;
  }
  const [existing] = await db
    .select({ razorpayOrderId: orders.razorpayOrderId })
    .from(orders)
    .where(eq(orders.id, orderId));
  return existing?.razorpayOrderId ?? razorpayOrderId;
}

export async function findOrderIdByRazorpayOrderId(
  razorpayOrderId: string
): Promise<string | null> {
  await ensureSeeded();
  const db = getDb();
  const [row] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(eq(orders.razorpayOrderId, razorpayOrderId));
  return row?.id ?? null;
}

export async function confirmRazorpayPayment(
  orderId: string,
  razorpayOrderId: string,
  razorpayPaymentId: string
): Promise<Order | null> {
  await ensureSeeded();
  const db = getDb();

  return db.transaction(async (tx) => {
    const cfg = await loadSettingsRow(tx as unknown as DbExecutor);
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update");
    if (!existing) return null;

    if (existing.status === "cancelled") {
      // Payment arrived after 5-min hold expired; record payment & flag for Admin refund
      const now = new Date();
      const [flagged] = await tx
        .update(orders)
        .set({
          razorpayOrderId,
          razorpayPaymentId,
          upiRef: razorpayPaymentId,
          refundRequested: true,
          updatedAt: now,
        })
        .where(eq(orders.id, orderId))
        .returning();

      await appendAudit(
        tx as unknown as DbExecutor,
        "gateway",
        "late_payment_after_expiry",
        "order",
        orderId,
        { status: "cancelled" },
        { razorpayOrderId, razorpayPaymentId, refundRequested: true }
      );

      const [hydrated] = await hydrateOrders(
        tx as unknown as DbExecutor,
        [flagged],
        cfg
      );
      return hydrated ?? null;
    }

    if (existing.status !== "pending_payment") {
      // Idempotent if webhook & client verify both fire
      const [hydrated] = await hydrateOrders(
        tx as unknown as DbExecutor,
        [existing],
        cfg
      );
      return hydrated ?? null;
    }

    const now = new Date();
    const [updated] = await tx
      .update(orders)
      .set({
        status: "paid",
        razorpayOrderId,
        razorpayPaymentId,
        upiRef: razorpayPaymentId,
        paidAt: existing.paidAt ?? now,
        updatedAt: now,
      })
      .where(eq(orders.id, orderId))
      .returning();

    await appendAudit(
      tx as unknown as DbExecutor,
      "gateway",
      "payment_confirmed",
      "order",
      orderId,
      { status: "pending_payment" },
      { status: "paid", razorpayOrderId, razorpayPaymentId }
    );

    const [hydrated] = await hydrateOrders(
      tx as unknown as DbExecutor,
      [updated],
      cfg
    );
    return hydrated ?? null;
  });
}

function formatIstYmd(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatIstShortDay(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  }).format(date);
}

function formatHour12(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

function parseIstYmdUtc(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const year = Number.parseInt(m[1], 10);
  const month = Number.parseInt(m[2], 10);
  const day = Number.parseInt(m[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - IST_OFFSET_MS);
  return formatIstYmd(utc) === ymd.trim() ? utc : null;
}

export async function getOwnerSummary(
  range: OwnerRange = "today",
  customFrom?: string,
  customTo?: string
): Promise<OwnerSummary> {
  await ensureSeeded();
  const db = getDb();

  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const todayStartUtc = new Date(
    Date.UTC(
      istNow.getUTCFullYear(),
      istNow.getUTCMonth(),
      istNow.getUTCDate(),
      0,
      0,
      0,
      0
    ) - IST_OFFSET_MS
  );
  const todayYmd = formatIstYmd(todayStartUtc);
  const yesterdayStartUtc = new Date(todayStartUtc.getTime() - DAY_MS);

  let rangeStartUtc: Date;
  let rangeEndUtc: Date;
  let resolvedFrom: string | undefined;
  let resolvedTo: string | undefined;

  if (range === "custom") {
    let startUtc = (customFrom ? parseIstYmdUtc(customFrom) : null) ?? todayStartUtc;
    let endDayStartUtc = (customTo ? parseIstYmdUtc(customTo) : null) ?? startUtc;
    if (startUtc.getTime() > endDayStartUtc.getTime()) {
      const tmp = startUtc;
      startUtc = endDayStartUtc;
      endDayStartUtc = tmp;
    }
    const maxSpanMs = 89 * DAY_MS;
    if (endDayStartUtc.getTime() - startUtc.getTime() > maxSpanMs) {
      startUtc = new Date(endDayStartUtc.getTime() - maxSpanMs);
    }
    rangeStartUtc = startUtc;
    rangeEndUtc = new Date(endDayStartUtc.getTime() + DAY_MS - 1);
    resolvedFrom = formatIstYmd(startUtc);
    resolvedTo = formatIstYmd(endDayStartUtc);
  } else {
    rangeStartUtc =
      range === "today"
        ? todayStartUtc
        : range === "7d"
          ? new Date(todayStartUtc.getTime() - 6 * DAY_MS)
          : new Date(todayStartUtc.getTime() - 29 * DAY_MS);
    rangeEndUtc = new Date(todayStartUtc.getTime() + DAY_MS - 1);
    resolvedFrom = formatIstYmd(rangeStartUtc);
    resolvedTo = todayYmd;
  }

  const isSingleDay =
    range === "today" || (range === "custom" && resolvedFrom === resolvedTo);
  const queryStartUtc =
    range === "today" ? yesterdayStartUtc : rangeStartUtc;

  const paidStatuses = [
    "paid",
    "accepted",
    "preparing",
    "packing",
    "ready",
    "collected",
  ] as const;

  const [cfg, screenRows, showRows, itemRows, orderRows] =
    await Promise.all([
      loadSettingsRow(db),
      db.select().from(screens).orderBy(asc(screens.screenNumber)),
      db.select().from(shows),
      db.select().from(menuItems).where(eq(menuItems.archived, false)),
      db
        .select({
          id: orders.id,
          screenNumber: orders.screenNumber,
          showId: orders.showId,
          movieName: orders.movieName,
          status: orders.status,
          totalPaise: orders.totalPaise,
          refundRequested: orders.refundRequested,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .where(
          and(
            gte(orders.createdAt, queryStartUtc),
            lte(orders.createdAt, rangeEndUtc)
          )
        ),
    ]);

  const showSlots = showRows.map(toShowSlot);
  const resolvedScreens = screenRows.map((s) =>
    resolveScreenState(s, showSlots, cfg)
  );
  const activeScreensCount = resolvedScreens.filter((s) => s.orderingOpen).length;

  let netRevenuePaise = 0;
  let refundedPaise = 0;
  let paidOrderCount = 0;
  let collectedCount = 0;
  let uncollectedReadyCount = 0;
  let refundRequestedCount = 0;
  let cancelledCount = 0;
  let yesterdayNetRevenuePaise = 0;

  const nowMs = Date.now();
  const screenMap = new Map<
    number,
    {
      orderingOpen: boolean;
      activeMovieName: string;
      revenuePaise: number;
      orders: number;
      showStats: Map<
        string,
        {
          showId?: string;
          movieName: string;
          startTime: string;
          status: "running" | "upcoming" | "ended" | "unscheduled";
          orders: number;
          revenuePaise: number;
          sortOrder: number;
        }
      >;
    }
  >();

  for (const rs of resolvedScreens) {
    const showStats = new Map<
      string,
      {
        showId?: string;
        movieName: string;
        startTime: string;
        status: "running" | "upcoming" | "ended" | "unscheduled";
        orders: number;
        revenuePaise: number;
        sortOrder: number;
      }
    >();

    const screenShows = showSlots
      .filter((sh) => sh.screenNumber === rs.screenNumber)
      .slice()
      .sort(
        (a, b) =>
          (parseTodayTimeMs(a.startTime) ?? 0) -
          (parseTodayTimeMs(b.startTime) ?? 0)
      );

    for (const sh of screenShows) {
      const span = normalizeShowSpan(
        sh.startTime,
        sh.intervalStartTime,
        sh.intervalEndTime,
        sh.endTime
      );
      let status: "running" | "upcoming" | "ended" = "upcoming";
      if (span) {
        const isRunning =
          (nowMs >= span.startMs && nowMs <= span.endMs) ||
          (nowMs >= span.startMs - DAY_MS && nowMs <= span.endMs - DAY_MS);
        if (isRunning) {
          status = "running";
        } else if (nowMs > span.endMs) {
          status = "ended";
        } else {
          status = "upcoming";
        }
      }
      showStats.set(sh.id, {
        showId: sh.id,
        movieName: sh.movieName,
        startTime: sh.startTime,
        status,
        orders: 0,
        revenuePaise: 0,
        sortOrder: parseTodayTimeMs(sh.startTime) ?? 0,
      });
    }

    screenMap.set(rs.screenNumber, {
      orderingOpen: rs.orderingOpen,
      activeMovieName: rs.movieName,
      revenuePaise: 0,
      orders: 0,
      showStats,
    });
  }

  const paidSet = new Set<string>(paidStatuses);

  // Pre-build trend buckets
  const hourBuckets = new Map<number, { revenuePaise: number; orders: number }>();
  for (let h = 0; h < 24; h++) {
    hourBuckets.set(h, { revenuePaise: 0, orders: 0 });
  }
  const dayBuckets = new Map<
    string,
    { label: string; revenuePaise: number; orders: number }
  >();
  if (!isSingleDay) {
    const totalDays =
      Math.max(
        1,
        Math.round((rangeEndUtc.getTime() + 1 - rangeStartUtc.getTime()) / DAY_MS)
      );
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(rangeStartUtc.getTime() + i * DAY_MS);
      dayBuckets.set(formatIstYmd(d), {
        label: formatIstShortDay(d),
        revenuePaise: 0,
        orders: 0,
      });
    }
  }

  // Pre-build trend buckets

  for (const row of orderRows) {
    const createdMs = row.createdAt.getTime();
    const isInRange = createdMs >= rangeStartUtc.getTime();
    const isYesterday =
      createdMs >= yesterdayStartUtc.getTime() &&
      createdMs < todayStartUtc.getTime();

    if (isYesterday && paidSet.has(row.status)) {
      yesterdayNetRevenuePaise += row.totalPaise;
    }
    if (!isInRange) continue;

    if (row.refundRequested && row.status !== "refunded") {
      refundRequestedCount += 1;
    }

    if (row.status === "refunded") {
      refundedPaise += row.totalPaise;
      continue;
    }

    if (row.status === "cancelled") {
      cancelledCount += 1;
      continue;
    }

    if (!paidSet.has(row.status)) continue;

    netRevenuePaise += row.totalPaise;
    paidOrderCount += 1;
    if (row.status === "collected") collectedCount += 1;
    if (row.status === "ready") uncollectedReadyCount += 1;

    let screenAgg = screenMap.get(row.screenNumber);
    if (!screenAgg) {
      screenAgg = {
        orderingOpen: false,
        activeMovieName: "No show scheduled",
        revenuePaise: 0,
        orders: 0,
        showStats: new Map(),
      };
      screenMap.set(row.screenNumber, screenAgg);
    }
    screenAgg.revenuePaise += row.totalPaise;
    screenAgg.orders += 1;

    const showKey =
      row.showId && screenAgg.showStats.has(row.showId)
        ? row.showId
        : `unscheduled:${row.movieName.trim() || "Walk-in / Unscheduled"}`;
    const existingShow = screenAgg.showStats.get(showKey);
    if (existingShow) {
      existingShow.orders += 1;
      existingShow.revenuePaise += row.totalPaise;
    } else {
      screenAgg.showStats.set(showKey, {
        showId: row.showId ?? undefined,
        movieName: row.movieName.trim() || "Walk-in / Unscheduled",
        startTime: "",
        status: "unscheduled",
        orders: 1,
        revenuePaise: row.totalPaise,
        sortOrder: Number.MAX_SAFE_INTEGER,
      });
    }

    if (isSingleDay) {
      const istHour = new Date(createdMs + IST_OFFSET_MS).getUTCHours();
      const bucket = hourBuckets.get(istHour);
      if (bucket) {
        bucket.revenuePaise += row.totalPaise;
        bucket.orders += 1;
      }
    } else {
      const ymd = formatIstYmd(row.createdAt);
      const bucket = dayBuckets.get(ymd);
      if (bucket) {
        bucket.revenuePaise += row.totalPaise;
        bucket.orders += 1;
      }
    }
  }

  const grossRevenuePaise = netRevenuePaise + refundedPaise;
  const aovPaise =
    paidOrderCount > 0 ? Math.round(netRevenuePaise / paidOrderCount) : 0;
  const revenueDeltaPct =
    range === "today" &&
    netRevenuePaise > 0 &&
    yesterdayNetRevenuePaise > 0
      ? Math.round(
          ((netRevenuePaise - yesterdayNetRevenuePaise) /
            yesterdayNetRevenuePaise) *
            100
        )
      : null;

  const trend = isSingleDay
    ? Array.from(hourBuckets.entries())
        .filter(([h, val]) => (h >= 9 && h <= 23) || val.orders > 0)
        .map(([h, val]) => ({
          label: formatHour12(h),
          revenuePaise: val.revenuePaise,
          orders: val.orders,
        }))
    : Array.from(dayBuckets.values());

  const statusPriority: Record<
    "running" | "upcoming" | "ended" | "unscheduled",
    number
  > = {
    running: 0,
    upcoming: 1,
    ended: 2,
    unscheduled: 3,
  };

  const byScreen = Array.from(screenMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([screenNumber, val]) => {
      const showsList = Array.from(val.showStats.values())
        .filter(
          (sh) =>
            sh.status === "running" ||
            sh.status === "upcoming" ||
            sh.orders > 0
        )
        .sort((a, b) => {
          const pDiff = statusPriority[a.status] - statusPriority[b.status];
          if (pDiff !== 0) return pDiff;
          return a.sortOrder - b.sortOrder;
        })
        .map(({ sortOrder: _sortOrder, ...rest }) => rest);

      return {
        screenNumber,
        orderingOpen: val.orderingOpen,
        activeMovieName: val.activeMovieName,
        revenuePaise: val.revenuePaise,
        orders: val.orders,
        shows: showsList,
      };
    });

  const threshold = cfg.lowStockThreshold ?? 5;
  const soldOutCount = itemRows.filter(
    (i) => !i.inStock || i.stockQty <= 0
  ).length;
  const lowStockCount = itemRows.filter(
    (i) => i.inStock && i.stockQty > 0 && i.stockQty <= threshold
  ).length;

  return {
    theatreName: cfg.name,
    pauseAllOrdering: cfg.pauseAllOrdering,
    activeScreensCount,
    totalScreensCount: screenRows.length,
    range,
    fromDate: resolvedFrom,
    toDate: resolvedTo,
    netRevenuePaise,
    grossRevenuePaise,
    refundedPaise,
    paidOrderCount,
    collectedCount,
    uncollectedReadyCount,
    refundRequestedCount,
    cancelledCount,
    aovPaise,
    yesterdayNetRevenuePaise,
    revenueDeltaPct,
    trend,
    byScreen,
    lowStockCount,
    soldOutCount,
    generatedAt: new Date().toISOString(),
  };
}

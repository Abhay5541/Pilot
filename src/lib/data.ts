import {
  CreateOrderInput,
  CreateOrderSchema,
  DataResult,
  MenuCategory,
  MenuItem,
  MenuResponse,
  Order,
  OrderLineItem,
  OrderStatus,
  ScreenInfo,
  ShowSlot,
  TheatreConfig,
  TheatreSettings,
} from "./types";

/**
 * Central theatre brand configuration.
 */
export const THEATRE_CONFIG: TheatreConfig = {
  slug: "grand-cinema",
  name: "GRAND CINEMA",
  tagline: "Order now, collect at the interval",
  taxRate: 0.05,
};

function formatClockOffset(minutesFromNow: number): string {
  const d = new Date(Date.now() + minutesFromNow * 60_000);
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function parseTodayTimeMs(timeStr?: string): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  const match12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (match12) {
    let hours = Number.parseInt(match12[1], 10);
    const mins = Number.parseInt(match12[2], 10);
    const meridiem = match12[3].toUpperCase();
    if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return null;
    if (meridiem === "PM" && hours !== 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
    const d = new Date();
    d.setHours(hours, mins, 0, 0);
    return d.getTime();
  }
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const hours = Number.parseInt(match24[1], 10);
    const mins = Number.parseInt(match24[2], 10);
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    const d = new Date();
    d.setHours(hours, mins, 0, 0);
    return d.getTime();
  }
  return null;
}

function pickActiveShowForScreen(screenNumber: number): ShowSlot | undefined {
  const screenShows = (store?.shows ?? INITIAL_SHOWS)
    .filter((s) => s.screenNumber === screenNumber)
    .slice()
    .sort((a, b) => {
      const am = parseTodayTimeMs(a.startTime) ?? 0;
      const bm = parseTodayTimeMs(b.startTime) ?? 0;
      return am - bm;
    });
  if (screenShows.length === 0) return undefined;

  const now = Date.now();
  // 1. Currently running show
  const running = screenShows.find((s) => {
    const start = parseTodayTimeMs(s.startTime);
    const end = parseTodayTimeMs(s.endTime);
    return start !== null && end !== null && now >= start && now <= end;
  });
  if (running) return running;

  // 2. Next upcoming show today
  const upcoming = screenShows.find((s) => {
    const end = parseTodayTimeMs(s.endTime);
    return end !== null && now <= end;
  });
  return upcoming ?? screenShows[screenShows.length - 1];
}

function resolveScreenState(raw: ScreenInfo): ScreenInfo {
  const theatreName = store?.settings.name ?? raw.theatreName;
  const activeShow = pickActiveShowForScreen(raw.screenNumber);
  const resolved: ScreenInfo = activeShow
    ? {
        ...raw,
        theatreName,
        movieName: activeShow.movieName,
        showTime: activeShow.startTime,
        intervalTime: activeShow.intervalStartTime,
        activeShowId: activeShow.id,
      }
    : { ...raw, theatreName };

  if (store?.settings.pauseAllOrdering || raw.autoSchedule === false || activeShow?.paused) {
    return {
      ...resolved,
      orderingOpen: false,
      intervalInMinutes: 0,
    };
  }

  const intervalMs = parseTodayTimeMs(resolved.intervalTime);
  if (intervalMs === null) {
    return resolved;
  }
  const cutoffMinutes = store?.settings.cutoffBeforeIntervalMinutes ?? 15;
  const now = Date.now();
  const endMs = activeShow ? parseTodayTimeMs(activeShow.endTime) : null;
  const intervalInMinutes = Math.max(0, Math.ceil((intervalMs - now) / 60_000));
  const orderingOpen =
    now < intervalMs - cutoffMinutes * 60_000 &&
    (endMs === null || now <= endMs);

  return {
    ...resolved,
    intervalInMinutes,
    orderingOpen,
  };
}

const INITIAL_SHOWS: ShowSlot[] = [
  {
    id: "shw_s1_1",
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    startTime: "10:00 AM",
    intervalStartTime: "11:30 AM",
    intervalEndTime: "11:45 AM",
    endTime: "1:05 PM",
  },
  {
    id: "shw_s1_2",
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    startTime: "2:00 PM",
    intervalStartTime: "11:30 PM",
    intervalEndTime: "11:45 PM",
    endTime: "11:55 PM",
  },
  {
    id: "shw_s2_1",
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    startTime: "10:30 AM",
    intervalStartTime: "12:00 PM",
    intervalEndTime: "12:15 PM",
    endTime: "1:35 PM",
  },
  {
    id: "shw_s2_2",
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    startTime: "2:15 PM",
    intervalStartTime: "11:45 PM",
    intervalEndTime: "11:55 PM",
    endTime: "11:59 PM",
  },
  {
    id: "shw_s3_1",
    screenNumber: 3,
    movieName: "Amaran",
    startTime: "7:00 PM",
    intervalStartTime: "7:45 PM",
    intervalEndTime: "8:00 PM",
    endTime: "9:45 PM",
    paused: true,
  },
];

const INITIAL_SCREENS: ScreenInfo[] = [
  {
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    showTime: "6:15 PM",
    intervalTime: "11:30 PM",
    autoSchedule: true,
    intervalInMinutes: 28,
    orderingOpen: true,
  },
  {
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    showTime: "6:45 PM",
    intervalTime: "11:45 PM",
    autoSchedule: true,
    intervalInMinutes: 18,
    orderingOpen: true,
  },
  {
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
    intervalTime: "7:45 PM",
    autoSchedule: false,
    intervalInMinutes: 0,
    orderingOpen: false,
  },
];

const INITIAL_MENU_ITEMS: MenuItem[] = [
  {
    id: "pop-salted-lg",
    name: "Salted Large",
    category: "popcorn",
    pricePaise: 22000,
    description: "Classic theatre butter & sea salt",
    icon: "popcorn",
    stockQty: 24,
    inStock: true,
  },
  {
    id: "pop-caramel-md",
    name: "Caramel Medium",
    category: "popcorn",
    pricePaise: 24000,
    description: "Warm golden caramel glaze",
    icon: "caramel_popcorn",
    stockQty: 16,
    inStock: true,
    isFeatured: true,
  },
  {
    id: "pop-cheese-md",
    name: "Cheese Tub",
    category: "popcorn",
    pricePaise: 26000,
    description: "Sharp cheddar dusting",
    icon: "popcorn",
    stockQty: 14,
    inStock: true,
  },
  {
    id: "drk-cola-500",
    name: "Cola 500 ml",
    category: "drinks",
    pricePaise: 12000,
    description: "Chilled fountain pour with ice",
    icon: "cola",
    stockQty: 30,
    inStock: true,
  },
  {
    id: "drk-lemon-500",
    name: "Masala Soda 500 ml",
    category: "drinks",
    pricePaise: 13000,
    description: "Fresh lime & jeera fizz",
    icon: "masala_soda",
    stockQty: 18,
    inStock: true,
  },
  {
    id: "snk-nachos-cheese",
    name: "Cheese Nachos",
    category: "snacks",
    pricePaise: 21000,
    description: "Crispy corn chips & jalapeño queso",
    icon: "nachos",
    stockQty: 0,
    inStock: false,
  },
  {
    id: "snk-samosa-2pc",
    name: "Punjabi Samosa (2 pcs)",
    category: "snacks",
    pricePaise: 14000,
    description: "Served hot with mint chutney",
    icon: "samosa",
    stockQty: 20,
    inStock: true,
    isVeg: true,
  },
  {
    id: "snk-chicken-nuggets",
    name: "Crispy Chicken Nuggets (6 pcs)",
    category: "snacks",
    pricePaise: 23000,
    description: "Golden fried bites with garlic dip",
    icon: "nuggets",
    stockQty: 14,
    inStock: true,
    isVeg: false,
  },
  {
    id: "snk-peri-chicken-pop",
    name: "Peri-Peri Chicken Popcorn",
    category: "snacks",
    pricePaise: 25000,
    description: "Spiced tender chicken bites",
    icon: "chicken_popcorn",
    stockQty: 12,
    inStock: true,
    isVeg: false,
    isFeatured: true,
  },
  {
    id: "cmb-pop-cola",
    name: "Popcorn + Cola Combo",
    category: "combos",
    pricePaise: 29000,
    description: "Salted Large + Cola 500 ml",
    icon: "combo",
    stockQty: 15,
    inStock: true,
    isCombo: true,
    savingsPaise: 5000,
  },
  {
    id: "cmb-caramel-duet",
    name: "Caramel Duet Combo",
    category: "combos",
    pricePaise: 32000,
    description: "Caramel Medium + Masala Soda 500 ml",
    icon: "caramel_popcorn",
    stockQty: 12,
    inStock: true,
    isCombo: true,
    savingsPaise: 5000,
  },
  {
    id: "cmb-samosa-fizz",
    name: "Samosa + Cola Duo",
    category: "combos",
    pricePaise: 22000,
    description: "Punjabi Samosa (2 pcs) + Cola 500 ml",
    icon: "samosa",
    stockQty: 18,
    inStock: true,
    isCombo: true,
    savingsPaise: 4000,
  },
  {
    id: "cmb-family-feast",
    name: "Interval Mega Pack",
    category: "combos",
    pricePaise: 52000,
    description: "Cheese Tub + Salted Large + 2 Colas",
    icon: "combo",
    stockQty: 10,
    inStock: true,
    isCombo: true,
    savingsPaise: 12000,
  },
];

const INITIAL_ORDERS: Order[] = [
  {
    id: "ord_7f9a2b4c8e1d",
    token: "A-042",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    showTime: "6:45 PM",
    customerName: "Rahul Sharma",
    seatNumber: "J-12",
    phone: "+91 98765 43210",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "pop-salted-lg",
        name: "Salted Large",
        quantity: 1,
        unitPricePaise: 22000,
        lineTotalPaise: 22000,
      },
      {
        itemId: "drk-cola-500",
        name: "Cola 500 ml",
        quantity: 2,
        unitPricePaise: 12000,
        lineTotalPaise: 24000,
      },
    ],
    subtotalPaise: 46000,
    taxPaise: 2300,
    totalPaise: 48300,
    status: "preparing",
    upiRef: "431299081244",
    createdAt: "2026-12-04T18:10:00.000Z",
    updatedAt: "2026-12-04T18:10:30.000Z",
  },
  {
    id: "ord_3c8e1a9d4b2f",
    token: "A-041",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    showTime: "6:45 PM",
    customerName: "Priya Nair",
    seatNumber: "F-08",
    phone: "+91 98111 22334",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "cmb-pop-cola",
        name: "Popcorn + Cola Combo",
        quantity: 1,
        unitPricePaise: 29000,
        lineTotalPaise: 29000,
      },
    ],
    subtotalPaise: 29000,
    taxPaise: 1450,
    totalPaise: 30450,
    status: "ready",
    upiRef: "431298552109",
    createdAt: "2026-12-04T18:05:00.000Z",
    updatedAt: "2026-12-04T18:08:00.000Z",
  },
  {
    id: "ord_9b4d7e2a1c6f",
    token: "A-039",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    showTime: "3:00 PM",
    customerName: "Vikram Rao",
    seatNumber: "D-04",
    phone: "+91 99001 55667",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "snk-samosa-2pc",
        name: "Punjabi Samosa (2 pcs)",
        quantity: 2,
        unitPricePaise: 14000,
        lineTotalPaise: 28000,
      },
    ],
    subtotalPaise: 28000,
    taxPaise: 1400,
    totalPaise: 29400,
    status: "collected",
    upiRef: "431297110088",
    createdAt: "2026-12-04T17:50:00.000Z",
    updatedAt: "2026-12-04T18:02:00.000Z",
    collectedAt: "2026-12-04T18:02:00.000Z",
  },
  {
    id: "ord_u1a8c3e5b7d9",
    token: "A-038",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
    customerName: "Ananya Iyer",
    seatNumber: "F-09",
    phone: "+91 98450 11223",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "pop-caramel-md",
        name: "Caramel Tub",
        quantity: 1,
        unitPricePaise: 24000,
        lineTotalPaise: 24000,
      },
      {
        itemId: "drk-lemon-500",
        name: "Masala Soda 500 ml",
        quantity: 1,
        unitPricePaise: 13000,
        lineTotalPaise: 13000,
      },
    ],
    subtotalPaise: 37000,
    taxPaise: 1850,
    totalPaise: 38850,
    status: "ready",
    upiRef: "431296551100",
    createdAt: "2026-12-04T17:40:00.000Z",
    updatedAt: "2026-12-04T17:55:00.000Z",
  },
  {
    id: "ord_u2b9d4f6a8c0",
    token: "A-037",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
    customerName: "Karthik Menon",
    seatNumber: "H-14",
    phone: "+91 97410 33445",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "cmb-couple",
        name: "Couple Combo",
        quantity: 1,
        unitPricePaise: 38000,
        lineTotalPaise: 38000,
      },
    ],
    subtotalPaise: 38000,
    taxPaise: 1900,
    totalPaise: 39900,
    status: "ready",
    refundRequested: true,
    upiRef: "431296449901",
    createdAt: "2026-12-04T17:35:00.000Z",
    updatedAt: "2026-12-04T17:50:00.000Z",
  },
  {
    id: "ord_u3c0e5a7b9d1",
    token: "A-036",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
    customerName: "Sneha Kulkarni",
    seatNumber: "B-05",
    phone: "+91 98801 77889",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "pop-salted-lg",
        name: "Salted Large",
        quantity: 1,
        unitPricePaise: 22000,
        lineTotalPaise: 22000,
      },
      {
        itemId: "drk-cola-500",
        name: "Cola 500 ml",
        quantity: 1,
        unitPricePaise: 12000,
        lineTotalPaise: 12000,
      },
    ],
    subtotalPaise: 34000,
    taxPaise: 1700,
    totalPaise: 35700,
    status: "ready",
    upiRef: "431296338812",
    createdAt: "2026-12-04T17:30:00.000Z",
    updatedAt: "2026-12-04T17:48:00.000Z",
  },
  {
    id: "ord_u4d1f6b8c0e2",
    token: "A-035",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
    customerName: "Rohan Deshmukh",
    seatNumber: "K-11",
    phone: "+91 99160 22334",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "snk-chicken-nuggets",
        name: "Crispy Chicken Nuggets (6 pcs)",
        quantity: 1,
        unitPricePaise: 23000,
        lineTotalPaise: 23000,
      },
    ],
    subtotalPaise: 23000,
    taxPaise: 1150,
    totalPaise: 24150,
    status: "preparing",
    refundRequested: true,
    upiRef: "431296227723",
    createdAt: "2026-12-04T17:25:00.000Z",
    updatedAt: "2026-12-04T17:42:00.000Z",
  },
  {
    id: "ord_u5e2a7c9d1f3",
    token: "A-034",
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
    customerName: "Meera Nair",
    seatNumber: "G-03",
    phone: "+91 98440 66554",
    pickupTiming: "during_interval",
    items: [
      {
        itemId: "pop-cheese-md",
        name: "Cheese Tub",
        quantity: 1,
        unitPricePaise: 26000,
        lineTotalPaise: 26000,
      },
      {
        itemId: "drk-cola-500",
        name: "Cola 500 ml",
        quantity: 2,
        unitPricePaise: 12000,
        lineTotalPaise: 24000,
      },
    ],
    subtotalPaise: 50000,
    taxPaise: 2500,
    totalPaise: 52500,
    status: "ready",
    upiRef: "431296116634",
    createdAt: "2026-12-04T17:20:00.000Z",
    updatedAt: "2026-12-04T17:40:00.000Z",
  },
];

const INITIAL_SETTINGS: TheatreSettings = {
  slug: THEATRE_CONFIG.slug,
  name: THEATRE_CONFIG.name,
  tagline: THEATRE_CONFIG.tagline,
  gstNumber: "29ABCDE1234F1Z5",
  taxRate: THEATRE_CONFIG.taxRate,
  platformFeePaise: 500,
  supportPhone: "+91 80 4123 4567",
  ebillFooterNote: "Thank you for visiting!",
  cutoffBeforeIntervalMinutes: 15,
  paymentHoldMinutes: 5,
  pauseAllOrdering: false,
  screenCount: 3,
  screenTokenPrefixes: { 1: "A", 2: "B", 3: "C" },
  pickupCounterLabel: "QR pickup counter",
  tokenPrefix: "A",
  uncollectedHoldWindow: "Show end + 30 min",
  staffPin: "1234",
};

interface MemoryStore {
  screens: ScreenInfo[];
  shows: ShowSlot[];
  menuItems: MenuItem[];
  orders: Order[];
  idempotencyStore: Map<string, Order>;
  tokenCounter: number;
  settings: TheatreSettings;
}

const globalForStore = globalThis as typeof globalThis & {
  __theatreSnacksStore?: MemoryStore;
};

const store: MemoryStore =
  globalForStore.__theatreSnacksStore ??
  (globalForStore.__theatreSnacksStore = {
    screens: INITIAL_SCREENS,
    shows: INITIAL_SHOWS,
    menuItems: INITIAL_MENU_ITEMS,
    orders: INITIAL_ORDERS,
    idempotencyStore: new Map<string, Order>(),
    tokenCounter: 43,
    settings: INITIAL_SETTINGS,
  });

if (!store.settings) {
  store.settings = { ...INITIAL_SETTINGS };
}
if (typeof store.settings.platformFeePaise !== "number") {
  store.settings.platformFeePaise = 500;
}
if (typeof store.settings.screenCount !== "number") {
  store.settings.screenCount = store.screens.length;
}
if (!store.settings.screenTokenPrefixes) {
  store.settings.screenTokenPrefixes = { 1: "A", 2: "B", 3: "C" };
}

function defaultTokenPrefixForScreen(screenNumber: number): string {
  if (screenNumber >= 1 && screenNumber <= 26) {
    return String.fromCharCode(64 + screenNumber);
  }
  return `S${screenNumber}`;
}
if (!store.shows) {
  store.shows = [...INITIAL_SHOWS];
}

const SCREENS = store.screens;
const SHOWS = store.shows;
const MENU_ITEMS = store.menuItems;
const ORDERS = store.orders;
const idempotencyStore = store.idempotencyStore;

function createPublicOrderId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ord_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `ord_${Math.random().toString(36).slice(2, 14)}`;
}

export async function getMenu(
  theatreSlug: string,
  screenNumber: number
): Promise<DataResult<MenuResponse>> {
  const rawScreen = SCREENS.find(
    (s) => s.theatreSlug === theatreSlug && s.screenNumber === screenNumber
  );
  const screen = rawScreen ? resolveScreenState(rawScreen) : undefined;

  if (!screen) {
    return {
      ok: false,
      error: "INVALID_QR",
      message: "This QR code does not match an active screen.",
    };
  }

  if (!screen.orderingOpen) {
    return {
      ok: false,
      error: "ORDERING_CLOSED",
      message: "Snack ordering is closed for this show.",
    };
  }

  const items = MENU_ITEMS.map((item) => ({ ...item }));
  const featuredCombo = items.find((i) => i.isCombo && i.inStock) ?? null;

  // Automatically compute top 5 most-sold in-stock items from recent/valid orders
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const validOrders = ORDERS.filter(
    (o) =>
      o.status !== "refunded" &&
      o.status !== "cancelled" &&
      o.status !== "pending_payment"
  );
  const recentOrders = validOrders.filter((o) => {
    const t = Date.parse(o.createdAt);
    return Number.isFinite(t) && t >= sevenDaysAgo;
  });
  const sourceOrders = recentOrders.length > 0 ? recentOrders : validOrders;

  const soldCounts = new Map<string, number>();
  for (const order of sourceOrders) {
    for (const line of order.items) {
      soldCounts.set(
        line.itemId,
        (soldCounts.get(line.itemId) ?? 0) + line.quantity
      );
    }
  }

  const inStockItems = items.filter((item) => item.inStock);
  const topPickIds = [...inStockItems]
    .sort((a, b) => (soldCounts.get(b.id) ?? 0) - (soldCounts.get(a.id) ?? 0))
    .slice(0, 5)
    .map((item) => item.id);

  const availableScreens = SCREENS.map(resolveScreenState)
    .filter((s) => s.orderingOpen)
    .map((s) => s.screenNumber);

  return {
    ok: true,
    data: {
      screen: { ...screen },
      availableScreens,
      items,
      featuredCombo,
      topPickIds,
    },
  };
}

export async function createOrder(
  rawInput: CreateOrderInput
): Promise<DataResult<Order>> {
  const parsed = CreateOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: "PAYMENT_FAILED",
      message: parsed.error.issues[0]?.message ?? "Invalid order request.",
    };
  }

  const input = parsed.data;

  const existing = idempotencyStore.get(input.idempotencyKey);
  if (existing) {
    return { ok: true, data: { ...existing } };
  }

  const rawScreen = SCREENS.find(
    (s) =>
      s.theatreSlug === input.theatreSlug &&
      s.screenNumber === input.screenNumber
  );
  const screen = rawScreen ? resolveScreenState(rawScreen) : undefined;

  if (!screen) {
    return {
      ok: false,
      error: "INVALID_QR",
      message: "This QR code does not match an active screen.",
    };
  }

  if (!screen.orderingOpen) {
    return {
      ok: false,
      error: "ORDERING_CLOSED",
      message: "Ordering has closed for this show.",
    };
  }

  const unavailableItemIds: string[] = [];
  const lineItems: OrderLineItem[] = [];

  for (const requested of input.items) {
    const menuItem = MENU_ITEMS.find((m) => m.id === requested.itemId);
    if (!menuItem || !menuItem.inStock || menuItem.stockQty < requested.quantity) {
      unavailableItemIds.push(requested.itemId);
      continue;
    }

    lineItems.push({
      itemId: menuItem.id,
      name: menuItem.name,
      quantity: requested.quantity,
      unitPricePaise: menuItem.pricePaise,
      lineTotalPaise: menuItem.pricePaise * requested.quantity,
    });
  }

  if (unavailableItemIds.length > 0) {
    return {
      ok: false,
      error: "SOLD_OUT",
      message: "One or more items in your cart just sold out.",
      unavailableItemIds,
    };
  }

  // Reserve stock quantities
  for (const line of lineItems) {
    const menuItem = MENU_ITEMS.find((m) => m.id === line.itemId);
    if (menuItem) {
      menuItem.stockQty = Math.max(0, menuItem.stockQty - line.quantity);
      menuItem.inStock = menuItem.stockQty > 0;
    }
  }

  const subtotalPaise = lineItems.reduce((sum, i) => sum + i.lineTotalPaise, 0);
  const taxPaise = Math.round(subtotalPaise * store.settings.taxRate);
  const platformFeePaise = store.settings.platformFeePaise ?? 0;
  const totalPaise = subtotalPaise + taxPaise + platformFeePaise;

  const rawPrefix =
    store.settings.screenTokenPrefixes?.[screen.screenNumber] ??
    defaultTokenPrefixForScreen(screen.screenNumber);
  const prefix =
    rawPrefix.trim().toUpperCase() ||
    defaultTokenPrefixForScreen(screen.screenNumber);
  const token = `${prefix}-${String(store.tokenCounter).padStart(3, "0")}`;
  store.tokenCounter += 1;

  const now = new Date().toISOString();
  const order: Order = {
    id: createPublicOrderId(),
    token,
    theatreSlug: screen.theatreSlug,
    theatreName: screen.theatreName,
    screenNumber: screen.screenNumber,
    movieName: screen.movieName,
    showTime: screen.showTime,
    customerName: input.customerName,
    seatNumber: input.seatNumber.toUpperCase(),
    phone: input.phone,
    pickupTiming: input.pickupTiming,
    items: lineItems,
    subtotalPaise,
    taxPaise,
    platformFeePaise,
    taxRate: store.settings.taxRate,
    gstNumber: store.settings.gstNumber,
    totalPaise,
    status: "pending_payment",
    createdAt: now,
    updatedAt: now,
  };

  ORDERS.unshift(order);
  idempotencyStore.set(input.idempotencyKey, order);

  return { ok: true, data: { ...order } };
}

export async function getOrder(orderId: string): Promise<Order | null> {
  const order = ORDERS.find((o) => o.id === orderId);
  return order ? { ...order, items: [...order.items] } : null;
}

export async function listOrders(status?: OrderStatus): Promise<Order[]> {
  const filtered = status
    ? ORDERS.filter((o) => o.status === status)
    : ORDERS;
  return filtered.map((o) => ({ ...o, items: [...o.items] }));
}

function isOrderInCurrentShow(order: Order): boolean {
  if (order.status === "cancelled" || order.status === "refunded") {
    return false;
  }
  const activeScreen = SCREENS.find(
    (s) =>
      s.theatreSlug === order.theatreSlug &&
      s.screenNumber === order.screenNumber &&
      s.orderingOpen
  );
  if (!activeScreen) return false;
  if (order.movieName !== activeScreen.movieName) return false;
  if (order.showTime && order.showTime !== activeScreen.showTime) return false;
  return true;
}

export async function listCurrentShowOrders(): Promise<Order[]> {
  return ORDERS.filter(isOrderInCurrentShow).map((o) => ({
    ...o,
    items: [...o.items],
  }));
}

export async function findOrdersByPhone(phoneQuery: string): Promise<Order[]> {
  const digits = phoneQuery.replace(/\D/g, "");
  if (digits.length < 4) return [];
  return ORDERS.filter(
    (o) =>
      isOrderInCurrentShow(o) &&
      o.phone.replace(/\D/g, "").endsWith(digits)
  ).map((o) => ({ ...o, items: [...o.items] }));
}

export async function updateOrderStatus(
  orderId: string,
  status?: OrderStatus,
  refundRequested?: boolean
): Promise<Order | null> {
  const order = ORDERS.find((o) => o.id === orderId);
  if (!order) return null;

  const now = new Date().toISOString();
  if (status) {
    order.status = status;
  }
  order.updatedAt = now;

  if (typeof refundRequested === "boolean") {
    order.refundRequested = refundRequested;
    if (refundRequested) {
      order.refundRequestedAt = now;
    }
  }

  if (status === "paid" && !order.upiRef) {
    order.upiRef = String(Math.floor(400000000000 + Math.random() * 99999999999));
  }
  if (status === "collected") {
    order.collectedAt = now;
    order.refundRequested = false;
  }
  if (status === "refunded") {
    order.refundedAt = now;
    order.refundRequested = false;
  }

  return { ...order, items: [...order.items] };
}

export async function listAllMenuItems(): Promise<MenuItem[]> {
  return MENU_ITEMS.map((item) => ({ ...item }));
}

export async function setMenuItemStock(
  itemId: string,
  inStock: boolean,
  stockQty?: number
): Promise<MenuItem | null> {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item) return null;
  if (typeof stockQty === "number") {
    item.stockQty = Math.max(0, stockQty);
    item.inStock = item.stockQty > 0;
  } else {
    item.inStock = inStock;
    if (inStock && item.stockQty === 0) item.stockQty = 10;
    if (!inStock) item.stockQty = 0;
  }
  return { ...item };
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
}): Promise<MenuItem> {
  const iconMap: Record<MenuCategory, MenuItem["icon"]> = {
    popcorn: "popcorn",
    drinks: "cola",
    snacks: "samosa",
    combos: "combo",
  };
  const newItem: MenuItem = {
    id: `itm_${Date.now().toString(36)}`,
    name: input.name,
    category: input.category,
    pricePaise: input.pricePaise,
    description: input.description,
    icon: iconMap[input.category],
    stockQty: Math.max(0, input.stockQty),
    inStock: input.stockQty > 0,
    isVeg: input.isVeg ?? true,
    isCombo: input.category === "combos",
    isFeatured: input.isFeatured ?? input.category === "combos",
    savingsPaise: input.savingsPaise,
  };
  MENU_ITEMS.push(newItem);
  return { ...newItem };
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
    >
  >
): Promise<MenuItem | null> {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item) return null;
  if (typeof patch.name === "string" && patch.name.trim()) {
    item.name = patch.name.trim();
  }
  if (patch.category) {
    item.category = patch.category;
    item.isCombo = patch.category === "combos";
  }
  if (typeof patch.pricePaise === "number" && patch.pricePaise >= 100) {
    item.pricePaise = patch.pricePaise;
  }
  if (typeof patch.stockQty === "number") {
    item.stockQty = Math.max(0, patch.stockQty);
    item.inStock = item.stockQty > 0;
  }
  if (typeof patch.description === "string") {
    item.description = patch.description.trim() || undefined;
  }
  if (typeof patch.isFeatured === "boolean") {
    item.isFeatured = patch.isFeatured;
  }
  if (typeof patch.savingsPaise === "number") {
    item.savingsPaise = patch.savingsPaise > 0 ? patch.savingsPaise : undefined;
  }
  return { ...item };
}

export async function listScreens(): Promise<ScreenInfo[]> {
  return SCREENS.map(resolveScreenState).sort(
    (a, b) => a.screenNumber - b.screenNumber
  );
}

export async function addScreen(input: {
  screenNumber?: number;
  movieName: string;
  showTime: string;
  intervalTime: string;
  autoSchedule?: boolean;
}): Promise<ScreenInfo | null> {
  const nextNumber =
    input.screenNumber ??
    (SCREENS.reduce((max, s) => Math.max(max, s.screenNumber), 0) + 1);

  if (SCREENS.some((s) => s.screenNumber === nextNumber)) {
    return null;
  }

  const newScreen: ScreenInfo = {
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: nextNumber,
    movieName: input.movieName.trim(),
    showTime: input.showTime.trim(),
    intervalTime: input.intervalTime.trim(),
    autoSchedule: input.autoSchedule ?? true,
    intervalInMinutes: 25,
    orderingOpen: true,
  };

  SCREENS.push(newScreen);
  store.settings.screenCount = SCREENS.length;
  store.settings.screenTokenPrefixes[nextNumber] =
    store.settings.screenTokenPrefixes[nextNumber] ??
    defaultTokenPrefixForScreen(nextNumber);
  return resolveScreenState(newScreen);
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
  const screen = SCREENS.find((s) => s.screenNumber === screenNumber);
  if (!screen) return null;
  if (typeof patch.movieName === "string") screen.movieName = patch.movieName;
  if (typeof patch.showTime === "string") screen.showTime = patch.showTime;
  if (typeof patch.intervalTime === "string") {
    screen.intervalTime = patch.intervalTime;
  }
  if (typeof patch.autoSchedule === "boolean") {
    screen.autoSchedule = patch.autoSchedule;
  }
  if (typeof patch.intervalInMinutes === "number") {
    screen.intervalInMinutes = Math.max(0, patch.intervalInMinutes);
  }
  if (typeof patch.orderingOpen === "boolean") {
    screen.orderingOpen = patch.orderingOpen;
  }
  return resolveScreenState(screen);
}

export async function listShows(): Promise<ShowSlot[]> {
  return [...SHOWS].sort((a, b) => {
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
  if (!SCREENS.some((s) => s.screenNumber === input.screenNumber)) {
    return { ok: false, error: `Screen ${input.screenNumber} does not exist.` };
  }
  const startMs = parseTodayTimeMs(input.startTime);
  const intStartMs = parseTodayTimeMs(input.intervalStartTime);
  const intEndMs = parseTodayTimeMs(input.intervalEndTime);
  const endMs = parseTodayTimeMs(input.endTime);

  if (
    startMs === null ||
    intStartMs === null ||
    intEndMs === null ||
    endMs === null
  ) {
    return {
      ok: false,
      error: "Use valid times like 10:00 AM or 2:30 PM.",
    };
  }
  if (startMs >= intStartMs || intStartMs > intEndMs || intEndMs >= endMs) {
    return {
      ok: false,
      error: "Times must be in order: Start < Interval Start <= Interval End < Show End.",
    };
  }

  const overlaps = SHOWS.some((s) => {
    if (s.screenNumber !== input.screenNumber) return false;
    const sStart = parseTodayTimeMs(s.startTime);
    const sEnd = parseTodayTimeMs(s.endTime);
    if (sStart === null || sEnd === null) return false;
    return startMs < sEnd && endMs > sStart;
  });
  if (overlaps) {
    return {
      ok: false,
      error: `Screen ${input.screenNumber} already has an overlapping show in that time window.`,
    };
  }

  const newShow: ShowSlot = {
    id: `shw_${Date.now().toString(36)}`,
    screenNumber: input.screenNumber,
    movieName: input.movieName.trim(),
    startTime: input.startTime.trim(),
    intervalStartTime: input.intervalStartTime.trim(),
    intervalEndTime: input.intervalEndTime.trim(),
    endTime: input.endTime.trim(),
    paused: false,
  };
  SHOWS.push(newShow);
  return { ok: true, show: { ...newShow } };
}

export async function updateShow(
  showId: string,
  patch: Partial<Omit<ShowSlot, "id" | "screenNumber">>
): Promise<ShowSlot | null> {
  const show = SHOWS.find((s) => s.id === showId);
  if (!show) return null;
  if (typeof patch.movieName === "string" && patch.movieName.trim()) {
    show.movieName = patch.movieName.trim();
  }
  if (typeof patch.startTime === "string") show.startTime = patch.startTime.trim();
  if (typeof patch.intervalStartTime === "string") {
    show.intervalStartTime = patch.intervalStartTime.trim();
  }
  if (typeof patch.intervalEndTime === "string") {
    show.intervalEndTime = patch.intervalEndTime.trim();
  }
  if (typeof patch.endTime === "string") show.endTime = patch.endTime.trim();
  if (typeof patch.paused === "boolean") show.paused = patch.paused;
  return { ...show };
}

export async function deleteShow(showId: string): Promise<boolean> {
  const idx = SHOWS.findIndex((s) => s.id === showId);
  if (idx === -1) return false;
  SHOWS.splice(idx, 1);
  return true;
}

export async function getSettings(): Promise<TheatreSettings> {
  const prefixes: Record<number, string> = {
    ...store.settings.screenTokenPrefixes,
  };
  for (const s of SCREENS) {
    if (!prefixes[s.screenNumber]) {
      prefixes[s.screenNumber] = defaultTokenPrefixForScreen(s.screenNumber);
    }
  }
  return {
    ...store.settings,
    screenCount: SCREENS.length,
    screenTokenPrefixes: prefixes,
  };
}

export async function updateSettings(
  patch: Partial<Omit<TheatreSettings, "slug">>
): Promise<TheatreSettings> {
  if (typeof patch.name === "string" && patch.name.trim()) {
    store.settings.name = patch.name.trim();
    THEATRE_CONFIG.name = store.settings.name;
    for (const scr of SCREENS) scr.theatreName = store.settings.name;
    for (const ord of ORDERS) ord.theatreName = store.settings.name;
  }
  if (typeof patch.tagline === "string") {
    store.settings.tagline = patch.tagline.trim();
    THEATRE_CONFIG.tagline = store.settings.tagline;
  }
  if (typeof patch.gstNumber === "string") {
    store.settings.gstNumber = patch.gstNumber.trim().toUpperCase();
  }
  if (typeof patch.taxRate === "number" && patch.taxRate >= 0) {
    store.settings.taxRate = patch.taxRate;
    THEATRE_CONFIG.taxRate = patch.taxRate;
  }
  if (typeof patch.platformFeePaise === "number" && patch.platformFeePaise >= 0) {
    store.settings.platformFeePaise = Math.round(patch.platformFeePaise);
  }
  if (typeof patch.supportPhone === "string") {
    store.settings.supportPhone = patch.supportPhone.trim();
  }
  if (typeof patch.ebillFooterNote === "string") {
    store.settings.ebillFooterNote = patch.ebillFooterNote.trim();
  }
  if (typeof patch.cutoffBeforeIntervalMinutes === "number") {
    store.settings.cutoffBeforeIntervalMinutes = Math.max(
      0,
      Math.round(patch.cutoffBeforeIntervalMinutes)
    );
  }
  if (typeof patch.paymentHoldMinutes === "number") {
    store.settings.paymentHoldMinutes = Math.max(
      1,
      Math.round(patch.paymentHoldMinutes)
    );
  }
  if (typeof patch.pauseAllOrdering === "boolean") {
    store.settings.pauseAllOrdering = patch.pauseAllOrdering;
  }
  if (typeof patch.pickupCounterLabel === "string") {
    store.settings.pickupCounterLabel = patch.pickupCounterLabel.trim();
  }
  if (typeof patch.tokenPrefix === "string" && patch.tokenPrefix.trim()) {
    store.settings.tokenPrefix = patch.tokenPrefix.trim().toUpperCase().slice(0, 3);
  }
  if (typeof patch.uncollectedHoldWindow === "string") {
    store.settings.uncollectedHoldWindow = patch.uncollectedHoldWindow.trim();
  }
  if (typeof patch.screenCount === "number" && patch.screenCount >= 1) {
    const target = Math.min(20, Math.max(1, Math.round(patch.screenCount)));
    // Add new screens if increasing
    while (SCREENS.length < target) {
      const nextNum =
        SCREENS.reduce((max, s) => Math.max(max, s.screenNumber), 0) + 1;
      SCREENS.push({
        theatreSlug: THEATRE_CONFIG.slug,
        theatreName: store.settings.name,
        screenNumber: nextNum,
        movieName: "Now Showing",
        showTime: "7:30 PM",
        intervalTime: "8:30 PM",
        autoSchedule: true,
        intervalInMinutes: 60,
        orderingOpen: true,
      });
      if (!store.settings.screenTokenPrefixes[nextNum]) {
        store.settings.screenTokenPrefixes[nextNum] =
          defaultTokenPrefixForScreen(nextNum);
      }
    }
    // Safely remove trailing screens only if they have no active orders
    while (SCREENS.length > target) {
      const maxNum = SCREENS.reduce((max, s) => Math.max(max, s.screenNumber), 0);
      const hasActiveOrders = ORDERS.some(
        (o) =>
          o.screenNumber === maxNum &&
          (o.status === "paid" ||
            o.status === "accepted" ||
            o.status === "preparing" ||
            o.status === "packing" ||
            o.status === "ready")
      );
      if (hasActiveOrders) break;
      const idx = SCREENS.findIndex((s) => s.screenNumber === maxNum);
      if (idx === -1) break;
      SCREENS.splice(idx, 1);
      for (let i = SHOWS.length - 1; i >= 0; i--) {
        if (SHOWS[i].screenNumber === maxNum) SHOWS.splice(i, 1);
      }
    }
    store.settings.screenCount = SCREENS.length;
  }
  if (patch.screenTokenPrefixes && typeof patch.screenTokenPrefixes === "object") {
    const nextPrefixes: Record<number, string> = {
      ...store.settings.screenTokenPrefixes,
    };
    for (const [k, v] of Object.entries(patch.screenTokenPrefixes)) {
      const num = Number.parseInt(k, 10);
      if (Number.isFinite(num) && num >= 1 && typeof v === "string" && v.trim()) {
        nextPrefixes[num] = v.trim().toUpperCase().slice(0, 3);
      }
    }
    store.settings.screenTokenPrefixes = nextPrefixes;
  }
  if (typeof patch.staffPin === "string" && /^[0-9]{4}$/.test(patch.staffPin)) {
    store.settings.staffPin = patch.staffPin;
  }
  return { ...store.settings };
}

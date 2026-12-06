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
  TheatreConfig,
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

const INITIAL_SCREENS: ScreenInfo[] = [
  {
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    showTime: "6:15 PM",
    intervalInMinutes: 28,
    orderingOpen: true,
  },
  {
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    showTime: "6:45 PM",
    intervalInMinutes: 18,
    orderingOpen: true,
  },
  {
    theatreSlug: THEATRE_CONFIG.slug,
    theatreName: THEATRE_CONFIG.name,
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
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
];

interface MemoryStore {
  screens: ScreenInfo[];
  menuItems: MenuItem[];
  orders: Order[];
  idempotencyStore: Map<string, Order>;
  tokenCounter: number;
}

const globalForStore = globalThis as typeof globalThis & {
  __theatreSnacksStore?: MemoryStore;
};

const store: MemoryStore =
  globalForStore.__theatreSnacksStore ??
  (globalForStore.__theatreSnacksStore = {
    screens: INITIAL_SCREENS,
    menuItems: INITIAL_MENU_ITEMS,
    orders: INITIAL_ORDERS,
    idempotencyStore: new Map<string, Order>(),
    tokenCounter: 43,
  });

const SCREENS = store.screens;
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
  const screen = SCREENS.find(
    (s) => s.theatreSlug === theatreSlug && s.screenNumber === screenNumber
  );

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
  const availableScreens = SCREENS.filter((s) => s.orderingOpen).map(
    (s) => s.screenNumber
  );

  return {
    ok: true,
    data: {
      screen: { ...screen },
      availableScreens,
      items,
      featuredCombo,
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

  const screen = SCREENS.find(
    (s) =>
      s.theatreSlug === input.theatreSlug &&
      s.screenNumber === input.screenNumber
  );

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
  const taxPaise = Math.round(subtotalPaise * THEATRE_CONFIG.taxRate);
  const totalPaise = subtotalPaise + taxPaise;

  const token = `A-${String(store.tokenCounter).padStart(3, "0")}`;
  store.tokenCounter += 1;

  const now = new Date().toISOString();
  const order: Order = {
    id: createPublicOrderId(),
    token,
    theatreSlug: screen.theatreSlug,
    theatreName: screen.theatreName,
    screenNumber: screen.screenNumber,
    movieName: screen.movieName,
    customerName: input.customerName,
    seatNumber: input.seatNumber.toUpperCase(),
    phone: input.phone,
    pickupTiming: input.pickupTiming,
    items: lineItems,
    subtotalPaise,
    taxPaise,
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

export async function findOrdersByPhone(phoneQuery: string): Promise<Order[]> {
  const digits = phoneQuery.replace(/\D/g, "");
  if (digits.length < 4) return [];
  return ORDERS.filter((o) =>
    o.phone.replace(/\D/g, "").endsWith(digits)
  ).map((o) => ({ ...o, items: [...o.items] }));
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<Order | null> {
  const order = ORDERS.find((o) => o.id === orderId);
  if (!order) return null;

  const now = new Date().toISOString();
  order.status = status;
  order.updatedAt = now;

  if (status === "paid" && !order.upiRef) {
    order.upiRef = String(Math.floor(400000000000 + Math.random() * 99999999999));
  }
  if (status === "collected") {
    order.collectedAt = now;
  }
  if (status === "refunded") {
    order.refundedAt = now;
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
  };
  MENU_ITEMS.push(newItem);
  return { ...newItem };
}

export async function updateMenuItem(
  itemId: string,
  patch: Partial<Pick<MenuItem, "name" | "category" | "pricePaise" | "stockQty">>
): Promise<MenuItem | null> {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item) return null;
  if (typeof patch.name === "string" && patch.name.trim()) {
    item.name = patch.name.trim();
  }
  if (patch.category) item.category = patch.category;
  if (typeof patch.pricePaise === "number" && patch.pricePaise >= 100) {
    item.pricePaise = patch.pricePaise;
  }
  if (typeof patch.stockQty === "number") {
    item.stockQty = Math.max(0, patch.stockQty);
    item.inStock = item.stockQty > 0;
  }
  return { ...item };
}

export async function listScreens(): Promise<ScreenInfo[]> {
  return SCREENS.map((s) => ({ ...s }));
}

export async function updateScreen(
  screenNumber: number,
  patch: Partial<
    Pick<ScreenInfo, "movieName" | "showTime" | "intervalInMinutes" | "orderingOpen">
  >
): Promise<ScreenInfo | null> {
  const screen = SCREENS.find((s) => s.screenNumber === screenNumber);
  if (!screen) return null;
  if (typeof patch.movieName === "string") screen.movieName = patch.movieName;
  if (typeof patch.showTime === "string") screen.showTime = patch.showTime;
  if (typeof patch.intervalInMinutes === "number") {
    screen.intervalInMinutes = Math.max(0, patch.intervalInMinutes);
  }
  if (typeof patch.orderingOpen === "boolean") {
    screen.orderingOpen = patch.orderingOpen;
  }
  return { ...screen };
}

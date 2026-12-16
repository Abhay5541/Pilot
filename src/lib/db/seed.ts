import { count } from "drizzle-orm";
import { getDb } from "./index";
import { menuItems, screens, settings, shows } from "./schema";
import type { MenuCategory, MenuItem } from "../types";

export const INITIAL_SHOWS = [
  {
    id: "shw_s1_1",
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    startTime: "10:00 AM",
    intervalStartTime: "11:30 AM",
    intervalEndTime: "11:45 AM",
    endTime: "1:05 PM",
    paused: false,
  },
  {
    id: "shw_s1_2",
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    startTime: "2:00 PM",
    intervalStartTime: "11:30 PM",
    intervalEndTime: "11:45 PM",
    endTime: "11:55 PM",
    paused: false,
  },
  {
    id: "shw_s2_1",
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    startTime: "10:30 AM",
    intervalStartTime: "12:00 PM",
    intervalEndTime: "12:15 PM",
    endTime: "1:35 PM",
    paused: false,
  },
  {
    id: "shw_s2_2",
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    startTime: "2:15 PM",
    intervalStartTime: "11:45 PM",
    intervalEndTime: "11:55 PM",
    endTime: "11:59 PM",
    paused: false,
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

export const INITIAL_SCREENS = [
  { screenNumber: 1, autoSchedule: true, orderingOpen: true },
  { screenNumber: 2, autoSchedule: true, orderingOpen: true },
  { screenNumber: 3, autoSchedule: false, orderingOpen: false },
];

export const INITIAL_MENU_ITEMS: Array<{
  id: string;
  name: string;
  category: MenuCategory;
  pricePaise: number;
  description: string;
  icon: MenuItem["icon"];
  stockQty: number;
  inStock: boolean;
  isVeg?: boolean;
  isFeatured?: boolean;
  isCombo?: boolean;
  savingsPaise?: number;
}> = [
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

let seedPromise: Promise<void> | null = null;
let seeded = false;

export async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      const db = getDb();
      const [{ value: settingsCount }] = await db
        .select({ value: count() })
        .from(settings);

      if (settingsCount === 0) {
        await db
          .insert(settings)
          .values({
            id: 1,
            slug: "grand-cinema",
            name: "GRAND CINEMA",
            tagline: "Order now, collect at the interval",
            gstNumber: "29ABCDE1234F1Z5",
            taxRateBps: 500,
            platformFeePaise: 500,
            platformFeeBps: 200,
            supportPhone: "+91 80 4123 4567",
            ebillFooterNote: "Thank you for visiting!",
            openBeforeShowMinutes: 10,
            cutoffBeforeIntervalMinutes: 15,
            paymentHoldMinutes: 5,
            pauseAllOrdering: false,
            screenCount: 3,
            screenTokenPrefixes: { 1: "A", 2: "B", 3: "C" },
            staffPin: "1234",
            adminEmail: process.env.ADMIN_EMAIL || "admin@cinema.com",
          })
          .onConflictDoNothing();

        await db.insert(screens).values(INITIAL_SCREENS).onConflictDoNothing();
        await db.insert(shows).values(INITIAL_SHOWS).onConflictDoNothing();
        await db
          .insert(menuItems)
          .values(
            INITIAL_MENU_ITEMS.map((item) => ({
              id: item.id,
              name: item.name,
              category: item.category,
              pricePaise: item.pricePaise,
              stockQty: item.stockQty,
              inStock: item.inStock,
              description: item.description,
              isFeatured: item.isFeatured ?? false,
              isCombo: item.isCombo ?? false,
              savingsPaise: item.savingsPaise ?? null,
              isVeg: item.isVeg ?? true,
              icon: item.icon,
            }))
          )
          .onConflictDoNothing();
      }
      seeded = true;
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

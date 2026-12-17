"use client";

import * as React from "react";
import { hapticTap } from "@/lib/haptics";
import { MotionConfig } from "motion/react";
import type { ScreenInfo } from "@/lib/types";

export interface CustomerDetails {
  name: string;
  phone: string;
  seatNumber: string;
  confirmed: boolean;
}

interface CartState {
  items: Record<string, number>;
  comboNotes?: Record<string, string>;
  idempotencyKey: string;
  customerDetails: CustomerDetails;
  showKey?: string;
  expiresAtMs?: number;
}

interface CartContextValue {
  items: Record<string, number>;
  comboNotes: Record<string, string>;
  hydrated: boolean;
  idempotencyKey: string;
  customerDetails: CustomerDetails;
  totalCount: number;
  theatreName: string;
  supportPhone: string;
  setCustomerDetails: (details: Partial<CustomerDetails>) => void;
  setComboNote: (itemId: string, note: string) => void;
  syncShowSession: (screen: ScreenInfo) => void;
  setQty: (itemId: string, qty: number) => void;
  increment: (itemId: string) => void;
  decrement: (itemId: string) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "theatre_snacks_cart_v2";

const DEFAULT_CUSTOMER: CustomerDetails = {
  name: "",
  phone: "",
  seatNumber: "",
  confirmed: false,
};

function buildShowSession(screen: ScreenInfo): {
  showKey: string;
  expiresAtMs: number;
} {
  const now = new Date();
  const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const showKey = `${ymd}::${screen.theatreSlug}::s${screen.screenNumber}::${screen.showTime}::${screen.movieName}`;
  const remainingMinutes =
    screen.intervalInMinutes > 0 ? screen.intervalInMinutes + 120 : 240;
  return {
    showKey,
    expiresAtMs: now.getTime() + remainingMinutes * 60_000,
  };
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

const CartContext = React.createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<CartState>({
    items: {},
    idempotencyKey: "",
    customerDetails: DEFAULT_CUSTOMER,
  });
  const [hydrated, setHydrated] = React.useState(false);
  const [theatreName, setTheatreName] = React.useState("GRAND CINEMA");
  const [supportPhone, setSupportPhone] = React.useState("+91 80 4123 4567");

  React.useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            settings?: { name?: string; supportPhone?: string };
          };
          if (data.settings?.name) setTheatreName(data.settings.name);
          if (data.settings?.supportPhone) {
            setSupportPhone(data.settings.supportPhone);
          }
        }
      } catch {
        // Ignore settings fetch errors
      }
    })();

    const onUpdated = (e: Event) => {
      const detail = (
        e as CustomEvent<{ name?: string; supportPhone?: string }>
      ).detail;
      if (detail?.name) setTheatreName(detail.name);
      if (detail?.supportPhone) setSupportPhone(detail.supportPhone);
    };
    window.addEventListener("theatre-settings-updated", onUpdated);
    return () => window.removeEventListener("theatre-settings-updated", onUpdated);
  }, []);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CartState>;
        const isExpired =
          typeof parsed?.expiresAtMs === "number" &&
          Date.now() > parsed.expiresAtMs;
        if (!isExpired && parsed && typeof parsed.items === "object" && parsed.items) {
          setState({
            items: parsed.items,
            idempotencyKey:
              typeof parsed.idempotencyKey === "string" &&
              parsed.idempotencyKey.length >= 8
                ? parsed.idempotencyKey
                : makeIdempotencyKey(),
            customerDetails: {
              ...DEFAULT_CUSTOMER,
              ...(parsed.customerDetails ?? {}),
            },
            showKey: typeof parsed.showKey === "string" ? parsed.showKey : undefined,
            expiresAtMs:
              typeof parsed.expiresAtMs === "number"
                ? parsed.expiresAtMs
                : undefined,
          });
          setHydrated(true);
          return;
        }
        if (isExpired) {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {
      // Ignore storage read errors in restricted environments
    }
    setState((prev) => ({
      ...prev,
      idempotencyKey: prev.idempotencyKey || makeIdempotencyKey(),
    }));
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }, [state, hydrated]);

  const setCustomerDetails = React.useCallback(
    (details: Partial<CustomerDetails>) => {
      setState((prev) => ({
        ...prev,
        customerDetails: { ...prev.customerDetails, ...details },
      }));
    },
    []
  );

  const syncShowSession = React.useCallback(
    (screen: ScreenInfo) => {
      if (!hydrated) return;
      const { showKey, expiresAtMs } = buildShowSession(screen);
      setState((prev) => {
        const isExpired =
          typeof prev.expiresAtMs === "number" && Date.now() > prev.expiresAtMs;
        const isDifferentShow = Boolean(prev.showKey && prev.showKey !== showKey);
        if (isExpired || isDifferentShow) {
          return {
            items: {},
            comboNotes: {},
            idempotencyKey: makeIdempotencyKey(),
            customerDetails: DEFAULT_CUSTOMER,
            showKey,
            expiresAtMs,
          };
        }
        if (prev.showKey === showKey) {
          return prev;
        }
        return {
          ...prev,
          showKey,
          expiresAtMs,
        };
      });
    },
    [hydrated]
  );

  const setQty = React.useCallback((itemId: string, qty: number) => {
    setState((prev) => {
      const nextItems = { ...prev.items };
      if (qty <= 0) {
        delete nextItems[itemId];
      } else {
        nextItems[itemId] = Math.min(20, qty);
      }
      return { ...prev, items: nextItems, idempotencyKey: makeIdempotencyKey() };
    });
  }, []);

  const increment = React.useCallback((itemId: string) => {
    hapticTap();
    setState((prev) => {
      const current = prev.items[itemId] ?? 0;
      return {
        ...prev,
        items: { ...prev.items, [itemId]: Math.min(20, current + 1) },
        idempotencyKey: makeIdempotencyKey(),
      };
    });
  }, []);

  const decrement = React.useCallback((itemId: string) => {
    hapticTap();
    setState((prev) => {
      const current = prev.items[itemId] ?? 0;
      const nextItems = { ...prev.items };
      if (current <= 1) {
        delete nextItems[itemId];
      } else {
        nextItems[itemId] = current - 1;
      }
      return { ...prev, items: nextItems, idempotencyKey: makeIdempotencyKey() };
    });
  }, []);

  const removeItem = React.useCallback((itemId: string) => {
    setState((prev) => {
      const nextItems = { ...prev.items };
      delete nextItems[itemId];
      return { ...prev, items: nextItems, idempotencyKey: makeIdempotencyKey() };
    });
  }, []);

  const setComboNote = React.useCallback((itemId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      comboNotes: { ...(prev.comboNotes ?? {}), [itemId]: note },
      idempotencyKey: makeIdempotencyKey(),
    }));
  }, []);

  const clearCart = React.useCallback(() => {
    setState((prev) => {
      const next: CartState = {
        ...prev,
        items: {},
        comboNotes: {},
        idempotencyKey: makeIdempotencyKey(),
        customerDetails: prev.customerDetails,
      };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const totalCount = React.useMemo(
    () => Object.values(state.items).reduce((sum, q) => sum + q, 0),
    [state.items]
  );

  const value = React.useMemo<CartContextValue>(
    () => ({
      items: state.items,
      comboNotes: state.comboNotes ?? {},
      hydrated,
      idempotencyKey: state.idempotencyKey,
      customerDetails: state.customerDetails,
      totalCount,
      theatreName,
      supportPhone,
      setCustomerDetails,
      setComboNote,
      syncShowSession,
      setQty,
      increment,
      decrement,
      removeItem,
      clearCart,
    }),
    [
      state,
      hydrated,
      totalCount,
      theatreName,
      supportPhone,
      setCustomerDetails,
      setComboNote,
      syncShowSession,
      setQty,
      increment,
      decrement,
      removeItem,
      clearCart,
    ]
  );

  return (
    <MotionConfig reducedMotion="user">
      <CartContext.Provider value={value}>{children}</CartContext.Provider>
    </MotionConfig>
  );
}

export function useCart(): CartContextValue {
  const ctx = React.useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}

export function useTheatreName(): string {
  const ctx = React.useContext(CartContext);
  return ctx?.theatreName || "GRAND CINEMA";
}

export function TheatreNameText() {
  const name = useTheatreName();
  return <>{name}</>;
}

export function useSupportPhone(): string {
  const ctx = React.useContext(CartContext);
  return ctx?.supportPhone || "+91 80 4123 4567";
}

export function SupportPhoneText() {
  const phone = useSupportPhone();
  return <>{phone}</>;
}

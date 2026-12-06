"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";

export interface CustomerDetails {
  name: string;
  phone: string;
  seatNumber: string;
  confirmed: boolean;
}

interface CartState {
  items: Record<string, number>;
  idempotencyKey: string;
  customerDetails: CustomerDetails;
}

interface CartContextValue {
  items: Record<string, number>;
  idempotencyKey: string;
  customerDetails: CustomerDetails;
  totalCount: number;
  setCustomerDetails: (details: Partial<CustomerDetails>) => void;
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

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CartState>;
        if (parsed && typeof parsed.items === "object" && parsed.items) {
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
          });
          setHydrated(true);
          return;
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

  const setQty = React.useCallback((itemId: string, qty: number) => {
    setState((prev) => {
      const nextItems = { ...prev.items };
      if (qty <= 0) {
        delete nextItems[itemId];
      } else {
        nextItems[itemId] = Math.min(20, qty);
      }
      return { ...prev, items: nextItems };
    });
  }, []);

  const increment = React.useCallback((itemId: string) => {
    setState((prev) => {
      const current = prev.items[itemId] ?? 0;
      return {
        ...prev,
        items: { ...prev.items, [itemId]: Math.min(20, current + 1) },
      };
    });
  }, []);

  const decrement = React.useCallback((itemId: string) => {
    setState((prev) => {
      const current = prev.items[itemId] ?? 0;
      const nextItems = { ...prev.items };
      if (current <= 1) {
        delete nextItems[itemId];
      } else {
        nextItems[itemId] = current - 1;
      }
      return { ...prev, items: nextItems };
    });
  }, []);

  const removeItem = React.useCallback((itemId: string) => {
    setState((prev) => {
      const nextItems = { ...prev.items };
      delete nextItems[itemId];
      return { ...prev, items: nextItems };
    });
  }, []);

  const clearCart = React.useCallback(() => {
    setState((prev) => ({
      items: {},
      idempotencyKey: makeIdempotencyKey(),
      customerDetails: prev.customerDetails,
    }));
  }, []);

  const totalCount = React.useMemo(
    () => Object.values(state.items).reduce((sum, q) => sum + q, 0),
    [state.items]
  );

  const value = React.useMemo<CartContextValue>(
    () => ({
      items: state.items,
      idempotencyKey: state.idempotencyKey,
      customerDetails: state.customerDetails,
      totalCount,
      setCustomerDetails,
      setQty,
      increment,
      decrement,
      removeItem,
      clearCart,
    }),
    [
      state,
      totalCount,
      setCustomerDetails,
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

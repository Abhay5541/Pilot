"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import type { Order } from "@/lib/types";
import { Button, Header, useCart } from "@/components";

export default function FindOrderPage() {
  const { customerDetails } = useCart();
  const [phone, setPhone] = React.useState(customerDetails.phone || "");
  const [lastOrderId, setLastOrderId] = React.useState<string | null>(null);
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const savedId = window.localStorage.getItem("theatre_snacks_last_order_v1");
      if (savedId) setLastOrderId(savedId);
    } catch {
      // Ignore storage read errors
    }
  }, []);

  React.useEffect(() => {
    if (customerDetails.phone && !phone) {
      setPhone(customerDetails.phone);
    }
  }, [customerDetails.phone, phone]);

  const search = React.useCallback(async (query: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/find?phone=${encodeURIComponent(query)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setError("Could not search orders right now.");
      } else {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(data.orders ?? []);
      }
    } catch {
      setError("Network error while searching orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void search("");
  }, [search]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <Header title="Find your order" showBack backHref="/" />

      <main className="flex-1 px-5 pb-8 pt-4">
        <p className="text-sm text-muted">
          Closed the page or lost signal? Enter the phone number you used.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void search(phone);
          }}
          className="mt-5"
        >
          <label
            htmlFor="find-phone"
            className="block text-sm font-semibold text-ink"
          >
            Phone number
          </label>
          <input
            id="find-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none focus:border-gold"
          />
          <div className="mt-3">
            <Button type="submit" fullWidth disabled={loading}>
              {loading ? "Searching..." : "Find my order"}
            </Button>
          </div>
        </form>

        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}

        {lastOrderId && (
          <Link
            href={`/order/${encodeURIComponent(lastOrderId)}`}
            className="mt-5 flex items-center justify-between rounded-[14px] border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold text-gold"
          >
            <span>Open your most recent e-bill</span>
            <span>›</span>
          </Link>
        )}

        <h2 className="mt-6 font-semibold text-ink">Today&apos;s orders</h2>

        {!loading && orders.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            No matching orders found for that number.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            {orders.map((order) => {
              const summary = order.items
                .map((i) => `${i.quantity} ${i.name}`)
                .join(" · ");
              const isReady = order.status === "ready";
              return (
                <motion.div
                  key={order.id}
                  whileTap={{ scale: 0.985 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.2 }}
                >
                  <Link
                    href={`/order/${encodeURIComponent(order.id)}`}
                    className="flex w-full items-center justify-between rounded-[16px] border border-line bg-surface p-4 text-left transition-colors hover:bg-surface-elevated"
                  >
                    <div>
                      <p className="font-display text-3xl font-bold text-gold">
                        {order.token}
                      </p>
                      <p className="text-xs font-medium text-ink">
                        Screen {order.screenNumber} · Seat {order.seatNumber}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">{summary}</p>
                    </div>
                    <div className="text-right">
                      <span
                        className={[
                          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold capitalize",
                          isReady ? "bg-ok text-bg" : "bg-line text-ink",
                        ].join(" ")}
                      >
                        {isReady && (
                          <span className="h-2 w-2 animate-pulse rounded-full bg-bg" />
                        )}
                        {order.status.replace("_", " ")}
                      </span>
                      <p className="mt-2 text-xs font-semibold text-gold">
                        Open e-bill ›
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

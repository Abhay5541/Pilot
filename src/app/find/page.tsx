"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiRepeatLine } from "@remixicon/react";
import { motion, useReducedMotion } from "motion/react";
import { formatRupees, type Order } from "@/lib/types";
import { Button, Header, useCart } from "@/components";
import { SearchField } from "@/components/base/search-field/search-field";
import { ShakeOnError } from "@/components/ShakeOnError";

export default function FindOrderPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { customerDetails, loadReorderItems } = useCart();
  const [phone, setPhone] = React.useState(customerDetails.phone || "");
  const [lastOrderId, setLastOrderId] = React.useState<string | null>(null);
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [searched, setSearched] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [shakeKey, setShakeKey] = React.useState(0);

  React.useEffect(() => {
    try {
      const savedId = window.localStorage.getItem("theatre_snacks_last_order_v1");
      if (savedId) setLastOrderId(savedId);
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const didPrefillPhoneRef = React.useRef(false);

  React.useEffect(() => {
    if (!didPrefillPhoneRef.current && customerDetails.phone) {
      didPrefillPhoneRef.current = true;
      setPhone((curr) => curr || customerDetails.phone);
    }
  }, [customerDetails.phone]);

  const search = React.useCallback(async (query: string) => {
    const digits = query.replace(/\D/g, "");
    if (digits.length < 10) {
      setOrders([]);
      setSearched(false);
      setError(
        query.trim() ? "Please enter your full 10-digit phone number." : null
      );
      if (query.trim()) setShakeKey((k) => k + 1);
      return;
    }
    setLoading(true);
    setSearched(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/find?phone=${encodeURIComponent(query)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setError("Could not search orders right now.");
        setShakeKey((k) => k + 1);
      } else {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(data.orders ?? []);
      }
    } catch {
      setError("Network error while searching orders.");
      setShakeKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (customerDetails.phone && customerDetails.phone.replace(/\D/g, "").length >= 10) {
      void search(customerDetails.phone);
    }
  }, [customerDetails.phone, search]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <Header title="Find your order" showBack backHref="/" />

      <main className="flex-1 px-5 pb-8 pt-4">
        <p className="text-sm text-muted">
          Closed the page or lost signal? Enter the phone number you used.
        </p>

        <ShakeOnError shakeKey={shakeKey}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void search(phone);
            }}
            className="mt-5"
          >
            <SearchField
              label="Phone number"
              shape="rounded"
              type="tel"
              isLoading={loading}
              value={phone}
              onChange={setPhone}
              onSubmit={() => void search(phone)}
              placeholder="+91 XXXXX XXXXX"
            />
            <div className="mt-3">
              <Button
                type="submit"
                fullWidth
                actionState={loading ? "loading" : "idle"}
                loadingLabel="Searching..."
              >
                Find my order
              </Button>
            </div>
          </form>
        </ShakeOnError>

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

        <div className="mt-6 flex items-center justify-between">
          <h2 className="font-semibold text-ink">Your active orders</h2>
          {!loading && orders.length > 0 && (
            <span className="text-xs text-muted">
              {orders.length} {orders.length === 1 ? "order" : "orders"}
            </span>
          )}
        </div>

        {!loading && orders.length === 0 ? (
          <div className="mt-3 rounded-xl border border-white/[0.07] bg-surface p-4 text-sm text-muted">
            <p>
              {searched
                ? "No active orders found for that phone number. Double-check the 10-digit number used at checkout."
                : "Enter your 10-digit phone number above to look up your active e-bills."}
            </p>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {orders.map((order) => {
              const summary = order.items
                .map((i) => `${i.quantity}× ${i.name}`)
                .join(" · ");
              const isReady = order.status === "ready";
              const isCollected = order.status === "collected";
              return (
                <motion.div
                  key={order.id}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.2 }}
                  className="flex flex-col"
                >
                  <Link
                    href={`/order/${encodeURIComponent(order.id)}`}
                    className={[
                      "group flex flex-1 flex-col rounded-[18px] border bg-surface p-3.5 text-left transition-colors hover:border-gold/50 hover:bg-surface-elevated",
                      isReady ? "border-ok/45" : "border-line",
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-2xl font-bold leading-none text-gold sm:text-3xl">
                        {order.token}
                      </p>
                      <span
                        className={[
                          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold capitalize sm:px-2.5 sm:py-1 sm:text-[11px]",
                          isReady
                            ? "bg-ok text-bg"
                            : isCollected
                            ? "bg-surface-elevated text-muted"
                            : "bg-gold/15 text-gold",
                        ].join(" ")}
                      >
                        {isReady && (
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-bg" />
                        )}
                        {order.status.replace("_", " ")}
                      </span>
                    </div>

                    <p className="mt-2.5 truncate text-xs font-semibold text-ink">
                      {order.movieName}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-muted">
                      Screen {order.screenNumber} · Seat {order.seatNumber}
                    </p>

                    <p className="mt-2 line-clamp-2 text-xs text-muted">
                      {summary}
                    </p>

                    <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs font-semibold">
                      <span className="text-ink">
                        {formatRupees(order.totalPaise)}
                      </span>
                      <span className="text-gold">Open e-bill ›</span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      loadReorderItems(
                        order.items.map((i) => ({
                          itemId: i.itemId,
                          quantity: i.quantity,
                        })),
                        {
                          name:
                            order.customerName === "Guest"
                              ? ""
                              : order.customerName,
                          phone: order.phone,
                          seatNumber: order.seatNumber,
                        }
                      );
                      router.push(
                        `/t/${encodeURIComponent(order.theatreSlug)}/s/${order.screenNumber}/cart`
                      );
                    }}
                    className="mt-1.5 inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-3 text-xs font-semibold text-ink transition-colors hover:border-gold/50 hover:text-gold active:scale-[0.98]"
                  >
                    <RiRepeatLine className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Reorder items</span>
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

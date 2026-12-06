"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { formatRupees, getErrorRoute, type Order } from "@/lib/types";
import { Button, Card, Header, useCart } from "@/components";

const UPI_PROVIDERS = [
  {
    name: "Google Pay",
    short: "GPay",
    badgeClass: "bg-ink text-bg",
  },
  {
    name: "PhonePe",
    short: "Pe",
    badgeClass: "bg-gold/20 text-gold border border-gold/40",
  },
  {
    name: "Paytm",
    short: "Pay",
    badgeClass: "bg-ok/20 text-ok border border-ok/40",
  },
] as const;

export function PayClient({ order }: { order: Order }) {
  const router = useRouter();
  const { clearCart } = useCart();

  const [provider, setProvider] = React.useState<string>("Google Pay");
  const [upiId, setUpiId] = React.useState("");
  const [secondsLeft, setSecondsLeft] = React.useState(300);
  const [paying, setPaying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const progress = secondsLeft / 300;

  const handlePay = async (
    outcome: "success" | "failed" | "pending" = "success"
  ) => {
    if (paying) return;
    setPaying(true);
    setError(null);

    if (outcome === "failed") {
      router.push(getErrorRoute("PAYMENT_FAILED", order.id));
      return;
    }

    if (outcome === "pending") {
      router.push(getErrorRoute("PAYMENT_PENDING", order.id));
      return;
    }

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "paid" }),
      });

      if (!res.ok) {
        setError("Could not confirm payment. Please retry.");
        setPaying(false);
        return;
      }

      try {
        window.localStorage.setItem("theatre_snacks_last_order_v1", order.id);
      } catch {
        // Ignore storage write errors
      }
      clearCart();
      router.push(`/order/${encodeURIComponent(order.id)}`);
    } catch {
      router.push(getErrorRoute("PAYMENT_PENDING", order.id));
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <Header
        title="Payment"
        subtitle={`Screen ${order.screenNumber} · Seat ${order.seatNumber}`}
        showBack
        backHref={`/t/${order.theatreSlug}/s/${order.screenNumber}/cart`}
      />

      <main className="flex-1 px-5 pb-8 pt-4">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold">
          <span className="shrink-0 text-ok">Menu ✓</span>
          <span aria-hidden="true" className="h-px flex-1 bg-ok/50" />
          <span className="shrink-0 text-ok">Cart ✓</span>
          <span aria-hidden="true" className="h-px flex-1 bg-ok/50" />
          <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-0.5 text-gold">
            Pay
          </span>
        </div>
        <Card className="py-5 text-center">
          <p className="text-xs font-semibold text-muted">Amount to pay</p>
          <p className="font-display mt-1 text-6xl font-bold text-gold">
            {formatRupees(order.totalPaise)}
          </p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-surface-elevated px-3 py-1 text-xs font-semibold text-muted">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                strokeWidth="2.5"
                className="stroke-line"
              />
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                strokeWidth="2.5"
                strokeDasharray={56.5}
                strokeDashoffset={56.5 * (1 - progress)}
                strokeLinecap="round"
                transform="rotate(-90 12 12)"
                className="stroke-gold transition-all duration-1000"
              />
            </svg>
            <span>Order held for {mm}:{ss} min</span>
          </div>
        </Card>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-danger bg-danger/15 p-3 text-sm text-ink"
          >
            {error}
          </div>
        )}

        <h2 className="mt-5 mb-2.5 text-sm font-semibold text-ink">
          Pay using
        </h2>
        <div className="grid grid-cols-3 gap-2.5">
          {UPI_PROVIDERS.map((item) => {
            const selected = provider === item.name;
            return (
              <motion.button
                key={item.name}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setProvider(item.name)}
                className={[
                  "relative rounded-[16px] border bg-surface px-2 py-4 text-sm font-semibold cursor-pointer",
                  selected ? "border-gold" : "border-line",
                ].join(" ")}
              >
                {selected && (
                  <motion.span
                    layoutId="upi-ring"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.3 }}
                    className="pointer-events-none absolute inset-0 rounded-[16px] ring-2 ring-gold/60"
                  />
                )}
                <span
                  className={[
                    "mx-auto mb-2.5 grid h-11 w-11 place-items-center rounded-full text-xs font-bold",
                    item.badgeClass,
                  ].join(" ")}
                >
                  {item.short}
                </span>
                <span className="block text-xs">{item.name}</span>
              </motion.button>
            );
          })}
        </div>

        <label
          htmlFor="upi-id"
          className="mt-5 block text-sm font-semibold text-ink"
        >
          Or enter UPI ID
        </label>
        <input
          id="upi-id"
          type="text"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          placeholder="name@bank"
          className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none focus:border-gold"
        />

        <div className="mt-6">
          {secondsLeft === 0 ? (
            <Card className="border-danger text-center">
              <p className="font-display text-xl font-bold text-danger">
                ORDER HOLD EXPIRED
              </p>
              <p className="mt-1 text-sm text-muted">
                Stock and prices may have changed. Return to your cart to
                refresh and pay.
              </p>
              <div className="mt-4">
                <Link
                  href={`/t/${order.theatreSlug}/s/${order.screenNumber}/cart`}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-gold font-bold text-bg"
                >
                  Return to cart
                </Link>
              </div>
            </Card>
          ) : (
            <Button
              fullWidth
              disabled={paying}
              onClick={() => handlePay("success")}
            >
              {paying ? "Confirming UPI..." : `Pay securely with ${provider}`}
            </Button>
          )}
        </div>

        <details className="mt-5 text-center text-xs text-muted">
          <summary className="cursor-pointer list-none underline hover:text-ink">
            Demo controls
          </summary>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={paying}
              onClick={() => handlePay("failed")}
              className="underline hover:text-ink cursor-pointer"
            >
              Simulate failed
            </button>
            <span>·</span>
            <button
              type="button"
              disabled={paying}
              onClick={() => handlePay("pending")}
              className="underline hover:text-ink cursor-pointer"
            >
              Simulate pending
            </button>
            <span>·</span>
            <button
              type="button"
              disabled={paying}
              onClick={() => setSecondsLeft(0)}
              className="underline hover:text-ink cursor-pointer"
            >
              Simulate expired
            </button>
          </div>
        </details>
      </main>

      <footer className="glass-chrome mt-auto border-t border-white/10 px-5 py-4 text-center text-xs text-muted">
        <p>Your token is issued only after payment is confirmed</p>
        <p className="mt-1.5 flex justify-center gap-3">
          <Link href="/terms" className="underline hover:text-ink">
            Terms
          </Link>
          <Link href="/privacy" className="underline hover:text-ink">
            Privacy
          </Link>
          <Link href="/refund-policy" className="underline hover:text-ink">
            Refunds
          </Link>
        </p>
      </footer>
    </div>
  );
}

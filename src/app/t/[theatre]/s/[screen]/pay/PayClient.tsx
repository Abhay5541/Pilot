"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { formatRupees, getErrorRoute, type Order } from "@/lib/types";
import { Button, Card, Header, useCart } from "@/components";
import { ProgressCircle } from "@/components/base/progress/progress";

export function PayClient({ order }: { order: Order }) {
  const router = useRouter();
  const pathname = usePathname();
  const { clearCart } = useCart();

  const [secondsLeft, setSecondsLeft] = React.useState(300);
  const [paying, setPaying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPaying(false);
    setError(null);
    setSecondsLeft(300);
    const onPageShow = () => {
      setPaying(false);
      setError(null);
      setSecondsLeft(300);
    };
    window.addEventListener("pageshow", onPageShow);
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [pathname, order.id]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const progress = secondsLeft / 300;

  const handlePay = async (
    outcome: "success" | "failed" | "pending" = "success"
  ) => {
    if (paying) return;
    setError(null);

    if (outcome === "failed") {
      router.push(getErrorRoute("PAYMENT_FAILED", order.id));
      return;
    }

    if (outcome === "pending") {
      router.push(getErrorRoute("PAYMENT_PENDING", order.id));
      return;
    }

    setPaying(true);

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

      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-8 pt-4">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold">
          <span className="shrink-0 text-ok">Menu ✓</span>
          <span aria-hidden="true" className="h-px flex-1 bg-ok/50" />
          <span className="shrink-0 text-ok">Cart ✓</span>
          <span aria-hidden="true" className="h-px flex-1 bg-ok/50" />
          <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-0.5 text-gold">
            Pay
          </span>
        </div>

        <div className="mb-4 flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-muted">
            <ProgressCircle
              size="sm"
              value={progress * 100}
              aria-label="Payment time remaining"
            />
            <span>Complete payment in {mm}:{ss} min</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-[12px] border border-danger bg-danger/15 p-3 text-sm text-ink"
          >
            {error}
          </div>
        )}

        {/* Itemized Bill Summary */}
        <Card className="overflow-hidden p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                Order bill
              </p>
              <h2 className="mt-0.5 font-display text-xl font-bold text-ink">
                {order.theatreName}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {order.movieName} · Screen {order.screenNumber} · Seat{" "}
                {order.seatNumber}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-surface-elevated px-2.5 py-1 text-[11px] font-semibold text-gold">
              During interval
            </span>
          </div>

          <div className="my-4 border-t border-dashed border-line" />

          <ul className="space-y-2.5 text-sm">
            {order.items.map((item) => (
              <li
                key={item.itemId}
                className="flex items-baseline justify-between gap-3"
              >
                <span className="text-ink">
                  <span className="font-semibold text-gold">
                    {item.quantity}×
                  </span>{" "}
                  {item.name}
                </span>
                <span className="shrink-0 font-semibold text-ink">
                  {formatRupees(item.lineTotalPaise)}
                </span>
              </li>
            ))}
          </ul>

          <div className="my-4 border-t border-dashed border-line" />

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-muted">
              <span>Subtotal</span>
              <span>{formatRupees(order.subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>
                Taxes ({Math.round((order.taxRate ?? 0.05) * 100)}%)
              </span>
              <span>{formatRupees(order.taxPaise)}</span>
            </div>
            {(order.platformFeePaise ?? 0) > 0 && (
              <div className="flex justify-between text-muted">
                <span>Platform fee</span>
                <span>{formatRupees(order.platformFeePaise ?? 0)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-2 text-base font-bold text-ink">
              <span>Total to pay</span>
              <span className="font-display text-3xl font-bold text-gold">
                {formatRupees(order.totalPaise)}
              </span>
            </div>
          </div>

          {order.gstNumber && (
            <p className="mt-2 text-[11px] text-muted">
              GSTIN: <span className="font-mono text-ink/80">{order.gstNumber}</span>
            </p>
          )}

          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="shrink-0 text-ok"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path
                d="m9 12 2 2 4-4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            E-bill &amp; pickup token for {order.customerName} ({order.phone})
          </p>
        </Card>

        <div className="mt-5">
          {secondsLeft === 0 ? (
            <Card className="border-line text-center">
              <p className="font-display text-xl font-bold text-danger">
                PAYMENT TIME EXPIRED
              </p>
              <p className="mt-1 text-sm text-muted">
                Your 5-minute payment window ended before payment was completed.
              </p>
              <div className="mt-4 space-y-2.5">
                <Button
                  fullWidth
                  onClick={() => {
                    setError(null);
                    setSecondsLeft(300);
                  }}
                >
                  Retry payment
                </Button>
                <Link
                  href={`/t/${order.theatreSlug}/s/${order.screenNumber}/cart`}
                  className="inline-flex min-h-[44px] items-center justify-center px-4 text-sm font-semibold text-muted underline underline-offset-4 hover:text-ink"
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
              {paying
                ? "Confirming payment..."
                : `Pay securely · ${formatRupees(order.totalPaise)}`}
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

      <footer className="mt-auto w-full px-4 pb-4">
        <div className="glass-chrome mx-auto w-full max-w-5xl rounded-[20px] border border-white/10 px-5 py-4 text-center text-xs text-muted shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)]">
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
        </div>
      </footer>
    </div>
  );
}

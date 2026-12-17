"use client";

import * as React from "react";
import Link from "next/link";
import Script from "next/script";
import { usePathname, useRouter } from "next/navigation";
import { formatRupees, getErrorRoute, type Order } from "@/lib/types";
import { hapticSuccess } from "@/lib/haptics";
import { Button, Card, Header, useCart } from "@/components";
import { ProgressCircle } from "@/components/base/progress/progress";

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (response: { error?: { description?: string } }) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
  }
}

export function PayClient({ order }: { order: Order }) {
  const router = useRouter();
  const pathname = usePathname();
  const { clearCart } = useCart();

  const [secondsLeft, setSecondsLeft] = React.useState(300);
  const [paying, setPaying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const preloadedRzpRef = React.useRef<{
    keyId?: string;
    razorpayOrderId?: string;
    amountPaise?: number;
    currency?: string;
    status?: string;
    error?: string;
  } | null>(null);
  const preloadPromiseRef = React.useRef<Promise<typeof preloadedRzpRef.current> | null>(null);

  const fetchRazorpayOrder = React.useCallback(async () => {
    try {
      const res = await fetch("/api/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = (await res.json()) as {
        keyId?: string;
        razorpayOrderId?: string;
        amountPaise?: number;
        currency?: string;
        status?: string;
        error?: string;
      };
      if (res.ok && data.keyId && data.razorpayOrderId) {
        preloadedRzpRef.current = data;
      }
      return data;
    } catch {
      return null;
    }
  }, [order.id]);

  React.useEffect(() => {
    if (order.status !== "pending_payment") return;
    if (!preloadPromiseRef.current) {
      preloadPromiseRef.current = fetchRazorpayOrder();
    }
  }, [order.status, fetchRazorpayOrder]);

  const unlockAudio = React.useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playPaymentSuccessChime = React.useCallback(async () => {
    try {
      const ctx = unlockAudio();
      if (!ctx) return;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      if (ctx.state !== "running") return;
      const now = ctx.currentTime;
      const playCrystalNote = (
        freq: number,
        startOffset: number,
        duration: number,
        peakGain: number
      ) => {
        const osc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        const shimmerGain = ctx.createGain();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + startOffset);

        // Subtle crystal overtone (2x) for GPay/Amazon Pay bell sparkle
        shimmer.type = "sine";
        shimmer.frequency.setValueAtTime(freq * 2, now + startOffset);
        shimmerGain.gain.setValueAtTime(0.18, now + startOffset);

        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);

        osc.connect(gain);
        shimmer.connect(shimmerGain);
        shimmerGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + startOffset);
        shimmer.start(now + startOffset);
        osc.stop(now + startOffset + duration);
        shimmer.stop(now + startOffset + duration);
      };

      // GPay / Amazon Pay style rapid crystal major-chord flourish (G5 -> B5 -> D6 -> G6)
      playCrystalNote(783.99, 0, 0.16, 0.28);
      playCrystalNote(987.77, 0.065, 0.18, 0.3);
      playCrystalNote(1174.66, 0.13, 0.2, 0.32);
      playCrystalNote(1567.98, 0.2, 0.65, 0.38);
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }, [unlockAudio]);

  const totalHoldSeconds = React.useMemo(() => {
    const createdMs = Date.parse(order.createdAt);
    const expiresMs = order.expiresAt ? Date.parse(order.expiresAt) : NaN;
    if (Number.isFinite(createdMs) && Number.isFinite(expiresMs) && expiresMs > createdMs) {
      return Math.max(60, Math.round((expiresMs - createdMs) / 1000));
    }
    return 300;
  }, [order.createdAt, order.expiresAt]);

  React.useEffect(() => {
    const calcRemaining = () => {
      const expiresMs = order.expiresAt ? Date.parse(order.expiresAt) : NaN;
      if (Number.isFinite(expiresMs)) {
        return Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
      }
      const createdMs = Date.parse(order.createdAt);
      if (!Number.isFinite(createdMs)) return totalHoldSeconds;
      return Math.max(
        0,
        Math.floor((createdMs + totalHoldSeconds * 1000 - Date.now()) / 1000)
      );
    };
    setPaying(false);
    setError(null);
    setSecondsLeft(calcRemaining());
    const onPageShow = () => {
      setPaying(false);
      setError(null);
      setSecondsLeft(calcRemaining());
    };
    window.addEventListener("pageshow", onPageShow);
    const timer = setInterval(() => {
      setSecondsLeft(calcRemaining());
    }, 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [pathname, order.id, order.createdAt, order.expiresAt, totalHoldSeconds]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const progress = totalHoldSeconds > 0 ? secondsLeft / totalHoldSeconds : 0;

  const handlePay = async () => {
    if (paying) return;
    unlockAudio();
    setError(null);
    setPaying(true);

    try {
      let data = preloadedRzpRef.current;
      if (!data && preloadPromiseRef.current) {
        data = await preloadPromiseRef.current;
      }
      if (!data || !data.keyId || !data.razorpayOrderId) {
        data = await fetchRazorpayOrder();
      }
      if (!data) {
        setError("Network issue while starting UPI. Please retry.");
        setPaying(false);
        return;
      }

      if (!data.keyId || !data.razorpayOrderId) {
        if (data.status === "cancelled" || data.status === "refunded") {
          router.replace(`/order/${encodeURIComponent(order.id)}/failed`);
          return;
        }
        if (
          data.status === "paid" ||
          data.status === "accepted" ||
          data.status === "preparing" ||
          data.status === "packing" ||
          data.status === "ready" ||
          data.status === "collected"
        ) {
          try {
            window.localStorage.setItem("theatre_snacks_last_order_v1", order.id);
            window.localStorage.removeItem("theatre_snacks_pending_clear_v1");
          } catch {
            // Ignore storage write errors
          }
          clearCart();
          router.replace(`/order/${encodeURIComponent(order.id)}`);
          return;
        }
        setError(data.error ?? "Could not start UPI payment. Please retry.");
        setPaying(false);
        return;
      }

      if (!window.Razorpay) {
        setError("Payment popup is still loading. Please tap again.");
        setPaying(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency ?? "INR",
        name: order.theatreName,
        description: `Screen ${order.screenNumber} · Seat ${order.seatNumber}`,
        order_id: data.razorpayOrderId,
        prefill: {
          name: order.customerName,
          contact: order.phone,
        },
        theme: {
          color: "#C8FF00",
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: order.id,
                ...response,
              }),
            });

            if (!verifyRes.ok) {
              try {
                window.localStorage.setItem("theatre_snacks_pending_clear_v1", order.id);
              } catch {
                // Ignore storage write errors
              }
              router.push(getErrorRoute("PAYMENT_PENDING", order.id));
              return;
            }

            try {
              window.localStorage.setItem("theatre_snacks_last_order_v1", order.id);
              window.localStorage.removeItem("theatre_snacks_pending_clear_v1");
            } catch {
              // Ignore storage write errors
            }
            hapticSuccess();
            void playPaymentSuccessChime();
            clearCart();
            router.push(`/order/${encodeURIComponent(order.id)}`);
          } catch {
            try {
              window.localStorage.setItem("theatre_snacks_pending_clear_v1", order.id);
            } catch {
              // Ignore storage write errors
            }
            router.push(getErrorRoute("PAYMENT_PENDING", order.id));
          }
        },
      });

      rzp.on("payment.failed", () => {
        setPaying(false);
        router.push(getErrorRoute("PAYMENT_FAILED", order.id));
      });

      rzp.open();
    } catch {
      try {
        window.localStorage.setItem("theatre_snacks_pending_clear_v1", order.id);
      } catch {
        // Ignore storage write errors
      }
      router.push(getErrorRoute("PAYMENT_PENDING", order.id));
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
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
              <div className="mt-4">
                <Link
                  href={`/t/${order.theatreSlug}/s/${order.screenNumber}/cart`}
                  className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] transition-transform active:scale-[0.98]"
                >
                  Return to cart
                </Link>
              </div>
            </Card>
          ) : (
            <Button
              fullWidth
              disabled={paying}
              onClick={handlePay}
            >
              {paying
                ? "Opening Razorpay..."
                : `Pay securely · ${formatRupees(order.totalPaise)}`}
            </Button>
          )}
        </div>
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

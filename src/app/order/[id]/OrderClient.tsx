"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiRepeatLine, RiWhatsappLine } from "@remixicon/react";
import { motion, useReducedMotion } from "motion/react";
import { formatRupees, type Order } from "@/lib/types";
import { subscribeToSingleOrder } from "@/lib/realtime";
import {
  Card,
  Header,
  StatusTimeline,
  TokenTicket,
} from "@/components";
import { ProgressBar } from "@/components/base/progress/progress";
import { useCart, useSupportPhone } from "@/components/CartContext";

export function OrderClient({ initialOrder }: { initialOrder: Order }) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [order, setOrder] = React.useState<Order>(initialOrder);
  const [retrying, setRetrying] = React.useState(false);
  const [ebillUrl, setEbillUrl] = React.useState(`/order/${initialOrder.id}`);
  const supportPhone = useSupportPhone();
  const { clearCart, loadReorderItems, hydrated } = useCart();

  const handleReorder = () => {
    loadReorderItems(
      order.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
      {
        name: order.customerName === "Guest" ? "" : order.customerName,
        phone: order.phone,
        seatNumber: order.seatNumber,
      }
    );
    router.push(
      `/t/${encodeURIComponent(order.theatreSlug)}/s/${order.screenNumber}/cart`
    );
  };

  React.useEffect(() => {
    setEbillUrl(window.location.href);
  }, [order.id]);

  React.useEffect(() => {
    if (
      !hydrated ||
      order.status === "pending_payment" ||
      order.status === "cancelled" ||
      order.status === "refunded"
    ) {
      return;
    }
    try {
      const pendingClearId = window.localStorage.getItem(
        "theatre_snacks_pending_clear_v1"
      );
      if (pendingClearId === order.id) {
        clearCart();
        window.localStorage.removeItem("theatre_snacks_pending_clear_v1");
        window.localStorage.setItem("theatre_snacks_last_order_v1", order.id);
      }
    } catch {
      // Ignore storage errors
    }
  }, [hydrated, order.id, order.status, clearCart]);

  const whatsappHref = React.useMemo(() => {
    const itemsText = order.items
      .map((i) => `${i.quantity}x ${i.name}`)
      .join(", ");
    const msg = [
      `*${order.theatreName}* · Snack E-Bill`,
      `Token: *${order.token}*`,
      `Screen ${order.screenNumber} · Seat ${order.seatNumber} (${order.movieName})`,
      `Items: ${itemsText}`,
      `Total Paid: ${formatRupees(order.totalPaise)}`,
      `Live Token & E-Bill: ${ebillUrl}`,
    ].join("\n");
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [order, ebillUrl]);
  const halfTaxPct =
    Math.round(((order.taxRate ?? 0.05) * 100 / 2) * 10) / 10;

  const menuHref = `/t/${order.theatreSlug}/s/${order.screenNumber}`;

  // Live polling (every 3.5s active, 10s when tab is hidden)
  React.useEffect(() => {
    if (order.status === "collected" || order.status === "refunded") {
      return;
    }

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout>;
    let lastUpdatedMs = Date.parse(order.updatedAt) || 0;

    const poll = async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const url =
          lastUpdatedMs > 0
            ? `/api/orders/${encodeURIComponent(order.id)}?since=${lastUpdatedMs}`
            : `/api/orders/${encodeURIComponent(order.id)}`;
        const res = await fetch(url, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.status === 304) {
          if (!cancelled) setRetrying(false);
        } else if (res.ok) {
          const data = (await res.json()) as { order?: Order };
          if (!cancelled && data.order) {
            const ts = Date.parse(data.order.updatedAt);
            if (Number.isFinite(ts) && ts > lastUpdatedMs) {
              lastUpdatedMs = ts;
            }
            setOrder(data.order);
            setRetrying(false);
          }
        } else {
          if (!cancelled) setRetrying(true);
        }
      } catch {
        if (!cancelled) setRetrying(true);
      } finally {
        clearTimeout(timeoutId);
      }

      if (!cancelled) {
        const intervalMs =
          typeof document !== "undefined" && document.hidden ? 10000 : 2500;
        timerId = setTimeout(poll, intervalMs);
      }
    };

    const unsubscribeRealtime = subscribeToSingleOrder(order.id, () => {
      if (!cancelled) {
        clearTimeout(timerId);
        void poll();
      }
    });

    const onVisibilityChange = () => {
      if (!document.hidden) {
        clearTimeout(timerId);
        void poll();
      }
    };

    timerId = setTimeout(poll, 2500);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      unsubscribeRealtime();
      clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [order.id, order.status]);

  if (order.status === "refunded") {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
        <Header title="E-bill" showBack backHref={menuHref} />
        <main className="flex flex-1 flex-col items-center justify-center px-5 text-center">
          <div className="grid h-20 w-20 place-items-center rounded-full bg-ok/20 text-4xl font-light text-ok">
            ✓
          </div>
          <h1 className="font-display mt-6 text-3xl font-bold tracking-wide">
            ORDER REFUNDED
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
            Order {order.token} was cancelled. {formatRupees(order.totalPaise)}{" "}
            goes back to your UPI account in 3–5 working days.
          </p>
          <Card className="mt-5 w-full max-w-md text-left text-sm text-muted">
            <div className="flex justify-between py-1">
              <span>Token</span>
              <span className="text-ink">{order.token}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Status</span>
              <span className="text-ink">Refunded</span>
            </div>
            <div className="flex justify-between py-1">
              <span>UPI ref</span>
              <span className="text-ink">{order.upiRef ?? "RF829104"}</span>
            </div>
          </Card>
        </main>
        <div className="mt-auto border-t border-line bg-surface px-5 pb-[22px] pt-3.5">
          <Link
            href={menuHref}
            className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg"
          >
            Order again
          </Link>
        </div>
      </div>
    );
  }

  const isReady = order.status === "ready";
  const isCollected = order.status === "collected";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <Header
        title="E-bill"
        subtitle={`${order.customerName} · Screen ${order.screenNumber} · Seat ${order.seatNumber}`}
        showBack
        backHref={menuHref}
        rightSlot={
          retrying ? (
            <span className="text-xs font-semibold text-gold">
              Reconnecting…
            </span>
          ) : null
        }
      />

      <main className="flex flex-1 flex-col gap-4 px-5 pb-6 pt-4">
        <div
          role="status"
          aria-live="polite"
          className={[
            "rounded-[12px] px-3.5 py-3 text-sm font-semibold",
            isReady
              ? "bg-ok text-bg font-bold"
              : isCollected
              ? "bg-line text-muted"
              : "bg-surface-elevated border border-line text-gold",
          ].join(" ")}
        >
          {isReady
            ? "Packed & Ready to collect. Head to the QR pickup counter"
            : isCollected
            ? "Collected. This token cannot be used again."
            : order.status === "preparing" || order.status === "packing"
            ? "Kitchen is preparing your snacks"
            : order.status === "accepted"
            ? "Order accepted by kitchen"
            : "Payment received. Waiting for kitchen to accept"}
        </div>

        <div className="relative">
          {isReady && (
            <motion.div
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0.7 }}
              animate={{ scale: 1.06, opacity: 0 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              className="pointer-events-none absolute inset-0 rounded-[24px] border-2 border-ok"
            />
          )}
          <TokenTicket
            token={order.token}
            theatreName={order.theatreName}
            screenNumber={order.screenNumber}
            movieName={order.movieName}
            customerName={order.customerName}
            seatNumber={order.seatNumber}
            status={order.status}
          />
        </div>

        <ProgressBar
          label="Preparation progress"
          size="md"
          value={
            order.status === "collected" || order.status === "ready"
              ? 100
              : order.status === "packing"
              ? 80
              : order.status === "preparing"
              ? 60
              : order.status === "accepted"
              ? 40
              : 20
          }
        />

            {isCollected ? (
          <Card className="text-sm text-muted">
            {order.items.map((item) => (
              <div key={item.itemId} className="flex justify-between py-1">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span>{formatRupees(item.lineTotalPaise)}</span>
              </div>
            ))}
            {(order.platformFeePaise ?? 0) > 0 && (
              <div className="flex justify-between py-1">
                <span>Platform fee</span>
                <span>{formatRupees(order.platformFeePaise ?? 0)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-white/[0.07] pt-3 font-semibold text-ink">
              <span>Total paid</span>
              <span>{formatRupees(order.totalPaise)}</span>
            </div>
            {order.gstNumber && (
              <p className="mt-2 text-[11px] text-muted">
                GSTIN: <span className="font-mono text-ink/80">{order.gstNumber}</span>
              </p>
            )}
          </Card>
        ) : (
          <StatusTimeline
            status={order.status}
            totalPaise={order.totalPaise}
            upiRef={order.upiRef}
            token={order.token}
          />
        )}

        <motion.a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
          transition={{ type: "spring", bounce: 0, duration: 0.16 }}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[16px] border border-ok/45 bg-ok/10 px-4 text-sm font-semibold text-ok transition-colors hover:bg-ok/20"
        >
          <RiWhatsappLine className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Save e-bill on WhatsApp</span>
        </motion.a>

        <details className="rounded-[16px] border border-white/[0.07] bg-surface p-3.5 text-xs text-muted">
          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-ink">
            <span>GST Tax Invoice · {formatRupees(order.totalPaise)}</span>
            <span className="text-gold">View details ▾</span>
          </summary>
          <div className="mt-3 space-y-1 border-t border-white/[0.07] pt-2.5">
            {order.gstNumber && (
              <p className="mb-1.5">GSTIN: {order.gstNumber}</p>
            )}
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatRupees(order.subtotalPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span>CGST ({halfTaxPct}%)</span>
              <span>{formatRupees(Math.floor(order.taxPaise / 2))}</span>
            </div>
            <div className="flex justify-between">
              <span>SGST ({halfTaxPct}%)</span>
              <span>{formatRupees(Math.ceil(order.taxPaise / 2))}</span>
            </div>
            {(order.platformFeePaise ?? 0) > 0 && (
              <div className="flex justify-between">
                <span>Platform fee</span>
                <span>{formatRupees(order.platformFeePaise ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-ink pt-1">
              <span>Total paid</span>
              <span>{formatRupees(order.totalPaise)}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-block underline text-gold transition-transform active:scale-[0.97] cursor-pointer"
              >
                Print / Save receipt
              </button>
              <a
                href={`tel:${supportPhone.replace(/[^+\d]/g, "")}`}
                className="text-muted underline hover:text-ink"
              >
                Support: {supportPhone}
              </a>
            </div>
          </div>
        </details>
      </main>

      <footer className="mt-auto w-full px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="glass-chrome mx-auto w-full max-w-5xl rounded-[20px] border border-white/10 px-5 py-4 text-center shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)]">
          {isCollected ? (
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleReorder}
                className="inline-flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-gold px-4 font-bold text-bg transition-transform active:scale-[0.98]"
              >
                <RiRepeatLine className="size-4 shrink-0" aria-hidden="true" />
                <span>Reorder items</span>
              </button>
              <Link
                href={menuHref}
                className="flex min-h-[52px] items-center justify-center rounded-[14px] border border-line bg-surface px-4 text-sm font-semibold text-ink transition-transform active:scale-[0.98]"
              >
                Menu
              </Link>
            </div>
          ) : (
            <p className="text-sm font-semibold text-ink">
              {isReady
                ? "Show this token to the staff to collect"
                : "Wait for the Ready alert, then come at the interval"}
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}

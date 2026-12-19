"use client";

import * as React from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatRupees, type Order } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { HoldConfirmButton } from "@/components/HoldConfirmButton";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { toast } from "@/components/base/toast/toast";
import { subscribeToTables } from "@/lib/realtime";

export default function AdminUncollectedPage() {
  const prefersReducedMotion = useReducedMotion();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refundTarget, setRefundTarget] = React.useState<Order | null>(null);

  const loadRefunds = React.useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(
          (data.orders ?? []).filter(
            (o) =>
              o.refundRequested === true &&
              o.status !== "refunded" &&
              o.status !== "collected"
          )
        );
      }
    } catch {
      toast.error("Could not load refund requests");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadRefunds();
    const unsubscribeRealtime = subscribeToTables(["orders"], () => {
      if (!document.hidden) void loadRefunds();
    });
    const timer = setInterval(() => {
      if (!document.hidden) void loadRefunds();
    }, 15000);
    return () => {
      unsubscribeRealtime();
      clearInterval(timer);
    };
  }, [loadRefunds]);

  const confirmRefund = async () => {
    if (!refundTarget) return;
    const target = refundTarget;
    setRefundTarget(null);

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(target.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "refunded" }),
      });
      if (res.ok) {
        setOrders((curr) => curr.filter((o) => o.id !== target.id));
        toast.success(`Refund issued for ${target.token}`);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Could not issue refund");
      }
    } catch {
      toast.error("Network error while issuing refund");
    }
  };

  const handleRejectRefund = async (order: Order) => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refundRequested: false }),
      });
      if (res.ok) {
        setOrders((curr) => curr.filter((o) => o.id !== order.id));
        toast.success(`Dismissed refund request for ${order.token}`);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Could not dismiss refund request");
      }
    } catch {
      toast.error("Network error while updating refund request");
    }
  };

  return (
    <AdminShell active="uncollected">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold">
            Uncollected · Refund requests
          </h1>
          <span className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-muted">
            {orders.length} requested
          </span>
        </div>

        <div className="rounded-xl border border-gold/35 bg-gold/10 px-4 py-3 text-sm text-ink">
          Refund requests sent from the Kitchen counter appear here for
          manager approval.
        </div>

        {loading ? (
          <div role="status" aria-busy="true" aria-label="Loading refund requests" className="space-y-3">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={`refund-skel-${idx}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-surface p-4"
              >
                <div className="flex flex-1 items-center gap-4">
                  <Skeleton shape="rect" className="h-14 w-20 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton shape="text" className="h-4 w-48" />
                    <Skeleton shape="text" className="h-3 w-36" />
                  </div>
                </div>
                <Skeleton shape="rect" className="h-11 w-28 rounded-xl" />
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
            No refund requests from kitchen right now.
          </p>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <article
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-surface p-4"
              >
                <div className="flex min-w-[220px] flex-1 items-center gap-4">
                  <div className="flex h-14 w-20 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-surface-elevated px-2 text-center">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Token
                    </span>
                    <span className="font-display text-2xl font-bold leading-none text-gold">
                      {order.token}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">
                      {order.items
                        .map((i) => `${i.quantity}× ${i.name}`)
                        .join(" · ")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {order.customerName} · Screen {order.screenNumber} · Seat{" "}
                      {order.seatNumber} · {order.phone}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-gold">
                      {formatRupees(order.totalPaise)} · Refund requested
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRejectRefund(order)}
                    className="min-h-[44px] rounded-lg border border-line px-4 py-2 text-xs font-semibold text-muted transition-colors hover:text-ink active:scale-[0.97] cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefundTarget(order)}
                    className="min-h-[44px] rounded-lg border border-danger/50 px-5 py-2 text-sm font-semibold text-danger transition-transform hover:bg-danger/10 active:scale-[0.97] cursor-pointer"
                  >
                    Issue refund
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <AlertDialog.Root
        open={Boolean(refundTarget)}
        onOpenChange={(open) => {
          if (!open) setRefundTarget(null);
        }}
      >
        <AnimatePresence>
          {refundTarget && (
            <AlertDialog.Portal forceMount>
              <AlertDialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: 1,
                    transition: {
                      duration: prefersReducedMotion ? 0.01 : 0.18,
                      ease: "easeOut",
                    },
                  }}
                  exit={{
                    opacity: 0,
                    transition: {
                      duration: prefersReducedMotion ? 0.01 : 0.14,
                      ease: "easeIn",
                    },
                  }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </AlertDialog.Overlay>
              <AlertDialog.Content asChild>
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.95 }
                  }
                  animate={{
                    opacity: 1,
                    scale: 1,
                    transition: {
                      duration: prefersReducedMotion ? 0.01 : 0.18,
                      ease: "easeOut",
                    },
                  }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          scale: 0.95,
                          transition: { duration: 0.14, ease: "easeIn" },
                        }
                  }
                  className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-6 shadow-2xl outline-none"
                >
                  <AlertDialog.Title className="font-display text-2xl font-bold text-ink">
                    Refund {refundTarget.token}?
                  </AlertDialog.Title>
                  <AlertDialog.Description className="mt-2 text-sm text-muted">
                    This will refund{" "}
                    <strong className="text-ink">
                      {formatRupees(refundTarget.totalPaise)}
                    </strong>{" "}
                    to {refundTarget.customerName} ({refundTarget.phone}) and
                    mark the order as refunded.
                  </AlertDialog.Description>
                  <div className="mt-6 flex justify-end gap-2">
                    <AlertDialog.Cancel asChild>
                      <button
                        type="button"
                        className="min-h-[44px] rounded-lg border border-line px-4 text-sm font-semibold text-ink transition-transform active:scale-[0.97] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </AlertDialog.Cancel>
                    <HoldConfirmButton
                      onConfirm={confirmRefund}
                      label="Hold to refund"
                      holdingLabel="Keep holding..."
                      confirmedLabel="Refunding"
                      variant="danger"
                    />
                  </div>
                </motion.div>
              </AlertDialog.Content>
            </AlertDialog.Portal>
          )}
        </AnimatePresence>
      </AlertDialog.Root>
    </AdminShell>
  );
}

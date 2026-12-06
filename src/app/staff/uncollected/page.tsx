"use client";

import * as React from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { AnimatePresence, motion } from "motion/react";
import type { Order } from "@/lib/types";
import { formatRupees } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";

export default function StaffUncollectedPage() {
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [refundTarget, setRefundTarget] = React.useState<Order | null>(null);

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(
          (data.orders ?? []).filter(
            (o) =>
              o.status === "ready" ||
              o.status === "packing" ||
              o.status === "preparing" ||
              o.status === "accepted" ||
              o.status === "paid"
          )
        );
      }
    })();
  }, []);

  const confirmRefund = async () => {
    if (!refundTarget) return;
    const target = refundTarget;
    setRefundTarget(null);

    const res = await fetch(`/api/orders/${encodeURIComponent(target.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "refunded" }),
    });
    if (res.ok) {
      setOrders((curr) => curr.filter((o) => o.id !== target.id));
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader active="uncollected" right="Show ended" />
      <main className="space-y-3 p-4">
        <div className="rounded-lg border border-gold/40 bg-gold/10 p-3 text-sm">
          {orders.length} orders were not collected. Hold them or refund.
        </div>

        {orders.map((order) => (
          <article
            key={order.id}
            className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface p-4"
          >
            <p className="font-display text-2xl font-bold text-gold">
              {order.token}
            </p>
            <div className="min-w-[180px] flex-1">
              <p className="text-sm font-medium">
                {order.items.map((i) => `${i.quantity} ${i.name}`).join(" · ")}
              </p>
              <p className="text-xs text-muted">
                {order.customerName} · Screen {order.screenNumber} · Seat{" "}
                {order.seatNumber} · {order.phone}
              </p>
            </div>
            <button
              type="button"
              className="min-h-[44px] rounded-lg border border-line px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              Hold for pickup
            </button>
            <button
              type="button"
              onClick={() => setRefundTarget(order)}
              className="min-h-[44px] rounded-lg border border-danger/50 px-4 py-2 text-sm font-semibold text-danger cursor-pointer"
            >
              Refund
            </button>
          </article>
        ))}
      </main>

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
                  animate={{ opacity: 1, transition: { duration: 0.18, ease: "easeOut" } }}
                  exit={{ opacity: 0, transition: { duration: 0.14, ease: "easeIn" } }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </AlertDialog.Overlay>
              <AlertDialog.Content asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    transition: { duration: 0.18, ease: "easeOut" },
                  }}
                  exit={{
                    opacity: 0,
                    scale: 0.95,
                    transition: { duration: 0.14, ease: "easeIn" },
                  }}
                  className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-6 shadow-2xl outline-none"
                >
                  <AlertDialog.Title className="font-display text-2xl font-bold text-ink">
                    Refund token {refundTarget.token}?
                  </AlertDialog.Title>
                  <AlertDialog.Description className="mt-2 text-sm text-muted">
                    {`This will cancel ${refundTarget.customerName}'s order and refund ${formatRupees(
                      refundTarget.totalPaise
                    )} to their UPI account. This cannot be undone.`}
                  </AlertDialog.Description>
                  <div className="mt-6 flex justify-end gap-2.5">
                    <AlertDialog.Cancel asChild>
                      <button
                        type="button"
                        className="min-h-[44px] rounded-xl border border-line px-4 text-sm font-semibold text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </AlertDialog.Cancel>
                    <AlertDialog.Action asChild>
                      <button
                        type="button"
                        onClick={confirmRefund}
                        className="min-h-[44px] rounded-xl bg-danger px-4 text-sm font-bold text-bg cursor-pointer"
                      >
                        Confirm refund
                      </button>
                    </AlertDialog.Action>
                  </div>
                </motion.div>
              </AlertDialog.Content>
            </AlertDialog.Portal>
          )}
        </AnimatePresence>
      </AlertDialog.Root>
    </div>
  );
}

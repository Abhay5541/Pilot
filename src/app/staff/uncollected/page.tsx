"use client";

import * as React from "react";
import type { Order } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";

export default function StaffUncollectedPage() {
  const [orders, setOrders] = React.useState<Order[]>([]);

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(
          (data.orders ?? []).filter(
            (o) => o.status === "ready" || o.status === "packing"
          )
        );
      }
    })();
  }, []);

  const handleRefund = async (order: Order) => {
    const confirmed = window.confirm(
      `Refund token ${order.token}? This cannot be undone.`
    );
    if (!confirmed) return;

    const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "refunded" }),
    });
    if (res.ok) {
      setOrders((curr) => curr.filter((o) => o.id !== order.id));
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
                {order.phone} · Screen {order.screenNumber}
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
              onClick={() => handleRefund(order)}
              className="min-h-[44px] rounded-lg border border-danger/50 px-4 py-2 text-sm font-semibold text-danger cursor-pointer"
            >
              Refund
            </button>
          </article>
        ))}
      </main>
    </div>
  );
}

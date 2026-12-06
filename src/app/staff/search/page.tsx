"use client";

import * as React from "react";
import { formatRupees, type Order } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";

export default function StaffSearchPage() {
  const [query, setQuery] = React.useState("");
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const loadOrders = React.useCallback(async () => {
    const res = await fetch("/api/orders", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { orders: Order[] };
      const list = data.orders ?? [];
      setOrders(list);
      setSelectedId((curr) => curr ?? list[0]?.id ?? null);
    }
  }, []);

  React.useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.token.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
    );
  }, [orders, query]);

  const selected =
    filtered.find((o) => o.id === selectedId) ?? filtered[0] ?? null;

  const markCollected = async (orderId: string) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "collected" }),
    });
    if (res.ok) {
      const data = (await res.json()) as { order: Order };
      setOrders((curr) =>
        curr.map((o) => (o.id === orderId ? data.order : o))
      );
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader active="search" right="Search orders" />
      <main className="grid gap-4 p-4 lg:grid-cols-[340px_1fr]">
        <section>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search token or phone"
            aria-label="Search token or phone"
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-gold"
          />
          <div className="mt-2 space-y-2">
            {filtered.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => setSelectedId(order.id)}
                className={[
                  "flex min-h-[48px] w-full items-center justify-between rounded-lg border p-3 text-left cursor-pointer",
                  selected?.id === order.id
                    ? "border-gold bg-surface-elevated"
                    : "border-line bg-surface",
                ].join(" ")}
              >
                <b className="font-display text-lg text-gold">{order.token}</b>
                <span className="text-xs text-muted capitalize">
                  {order.status.replace("_", " ")} · {order.phone}
                </span>
              </button>
            ))}
          </div>
        </section>

        {selected ? (
          <section className="h-fit rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-4xl font-bold text-gold">
                {selected.token}
              </h1>
              <span className="rounded-full bg-ok px-3 py-1 text-xs font-bold capitalize text-bg">
                {selected.status.replace("_", " ")}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              {selected.phone} · Screen {selected.screenNumber}
              {selected.upiRef ? ` · UPI ref ${selected.upiRef}` : ""}
            </p>
            <div className="my-5 space-y-1.5 border-y border-line py-3 text-sm">
              {selected.items.map((item) => (
                <div key={item.itemId} className="flex justify-between">
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <span>{formatRupees(item.lineTotalPaise)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-bold">
              <span>Total paid</span>
              <span>{formatRupees(selected.totalPaise)}</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => markCollected(selected.id)}
                className="min-h-[44px] rounded-lg bg-gold py-3 font-bold text-bg cursor-pointer"
              >
                Handed over
              </button>
              <button
                type="button"
                className="min-h-[44px] rounded-lg border border-line py-3 text-sm font-semibold text-ink cursor-pointer"
              >
                Flag issue
              </button>
            </div>
          </section>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
            No orders match your search.
          </div>
        )}
      </main>
    </div>
  );
}

"use client";

import * as React from "react";
import { formatRupees, type Order } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";

const HOURLY_BARS = [
  { hour: "12 PM", pct: 30, amount: "₹3,200" },
  { hour: "1 PM", pct: 45, amount: "₹4,900" },
  { hour: "2 PM", pct: 75, amount: "₹8,100" },
  { hour: "3 PM", pct: 100, amount: "₹11,400" },
  { hour: "4 PM", pct: 65, amount: "₹7,200" },
  { hour: "5 PM", pct: 42, amount: "₹4,600" },
  { hour: "6 PM", pct: 82, amount: "₹9,100" },
  { hour: "7 PM", pct: 91, amount: "₹10,200" },
];

export default function AdminReportsPage() {
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [hoveredHour, setHoveredHour] = React.useState<string | null>(null);

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(data.orders ?? []);
      }
    })();
  }, []);

  const totalSalesPaise = orders.reduce((sum, o) => sum + o.totalPaise, 0);
  const avgOrderPaise = orders.length
    ? Math.round(totalSalesPaise / orders.length)
    : 0;

  const topItems = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      for (const item of o.items) {
        counts.set(item.name, (counts.get(item.name) ?? 0) + item.quantity);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [orders]);

  const exportCsv = () => {
    const rows = [
      ["Token", "Name", "Screen", "Seat", "Status", "Total (INR)"].join(","),
      ...orders.map((o) =>
        [
          o.token,
          `"${o.customerName}"`,
          o.screenNumber,
          o.seatNumber,
          o.status,
          (o.totalPaise / 100).toFixed(2),
        ].join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "theatre-snacks-orders.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell active="reports">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Sales report</h1>
        <button
          type="button"
          onClick={exportCsv}
          className="min-h-[44px] rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-gold cursor-pointer"
        >
          Export CSV
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Orders", String(orders.length)],
          ["Sales", formatRupees(totalSalesPaise)],
          ["Average order", formatRupees(avgOrderPaise)],
          ["Collected", String(orders.filter((o) => o.status === "collected").length)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-line bg-surface p-4"
          >
            <p className="text-xs text-muted">{label}</p>
            <p className="font-display mt-2 text-3xl font-bold text-ink">
              {value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <section className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Sales by hour</h2>
            {hoveredHour && (
              <span className="rounded-full bg-surface-elevated px-3 py-1 text-xs font-semibold text-gold">
                {hoveredHour}
              </span>
            )}
          </div>
          <div className="mt-8 flex h-52 items-end gap-3">
            {HOURLY_BARS.map((bar) => (
              <button
                key={bar.hour}
                type="button"
                onMouseEnter={() => setHoveredHour(`${bar.hour} · ${bar.amount}`)}
                onMouseLeave={() => setHoveredHour(null)}
                onFocus={() => setHoveredHour(`${bar.hour} · ${bar.amount}`)}
                onClick={() => setHoveredHour(`${bar.hour} · ${bar.amount}`)}
                className="group relative flex h-full flex-1 flex-col justify-end cursor-pointer"
                aria-label={`${bar.hour}: ${bar.amount}`}
              >
                <div
                  className="w-full rounded-t-md bg-gold transition-opacity group-hover:opacity-80"
                  style={{ height: `${bar.pct}%` }}
                />
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted">
            <span>12 PM</span>
            <span>8 PM</span>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-semibold">Top items</h2>
          {topItems.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No orders yet.</p>
          ) : (
            topItems.map(([name, count]) => (
              <div
                key={name}
                className="flex justify-between border-b border-line py-4 text-sm last:border-b-0"
              >
                <span>{name}</span>
                <span className="text-muted">{count} sold</span>
              </div>
            ))
          )}
        </section>
      </div>
    </AdminShell>
  );
}

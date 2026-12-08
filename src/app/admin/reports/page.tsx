"use client";

import * as React from "react";
import {
  RiCheckDoubleLine,
  RiCoinsFill,
  RiShoppingBasket2Fill,
  RiTicket2Line,
} from "@remixicon/react";
import { motion, useReducedMotion } from "motion/react";
import { formatRupees, type Order } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import {
  StatCards,
  type Stat,
} from "@/components/application/dashboard/stat-cards";
import {
  RevenueChartCard,
  type RevenuePoint,
} from "@/components/application/dashboard/revenue-chart-card";
import {
  OrdersChartCard,
  type OrdersPoint,
} from "@/components/application/dashboard/orders-chart-card";

type ReportPeriod = "daily" | "weekly" | "monthly";

const REPORT_DATA: Record<
  ReportPeriod,
  {
    multiplier: number;
    revenue: RevenuePoint[];
    orders: OrdersPoint[];
  }
> = {
  daily: {
    multiplier: 1,
    revenue: [
      { label: "12 PM", current: 3200, previous: 2700 },
      { label: "1 PM", current: 4900, previous: 4100 },
      { label: "2 PM", current: 8100, previous: 6900 },
      { label: "3 PM", current: 11400, previous: 9400 },
      { label: "4 PM", current: 7200, previous: 6500 },
      { label: "5 PM", current: 4600, previous: 4200 },
      { label: "6 PM", current: 9100, previous: 7800 },
      { label: "7 PM", current: 10200, previous: 8900 },
    ],
    orders: [
      { label: "12 PM", current: 14, previous: 11 },
      { label: "1 PM", current: 21, previous: 18 },
      { label: "2 PM", current: 34, previous: 29 },
      { label: "3 PM", current: 46, previous: 38 },
      { label: "4 PM", current: 29, previous: 26 },
      { label: "5 PM", current: 19, previous: 17 },
      { label: "6 PM", current: 38, previous: 32 },
      { label: "7 PM", current: 42, previous: 36 },
    ],
  },
  weekly: {
    multiplier: 7,
    revenue: [
      { label: "Mon", current: 28400, previous: 24100 },
      { label: "Tue", current: 24900, previous: 22300 },
      { label: "Wed", current: 32100, previous: 28900 },
      { label: "Thu", current: 36500, previous: 31200 },
      { label: "Fri", current: 51200, previous: 44600 },
      { label: "Sat", current: 64800, previous: 56200 },
      { label: "Sun", current: 59600, previous: 52100 },
    ],
    orders: [
      { label: "Mon", current: 112, previous: 96 },
      { label: "Tue", current: 98, previous: 89 },
      { label: "Wed", current: 128, previous: 114 },
      { label: "Thu", current: 144, previous: 126 },
      { label: "Fri", current: 204, previous: 178 },
      { label: "Sat", current: 256, previous: 224 },
      { label: "Sun", current: 238, previous: 209 },
    ],
  },
  monthly: {
    multiplier: 30,
    revenue: [
      { label: "Week 1", current: 242000, previous: 210000 },
      { label: "Week 2", current: 271500, previous: 238000 },
      { label: "Week 3", current: 218000, previous: 202000 },
      { label: "Week 4", current: 319400, previous: 274000 },
    ],
    orders: [
      { label: "Week 1", current: 960, previous: 840 },
      { label: "Week 2", current: 1080, previous: 945 },
      { label: "Week 3", current: 870, previous: 810 },
      { label: "Week 4", current: 1260, previous: 1090 },
    ],
  },
};

export default function AdminReportsPage() {
  const prefersReducedMotion = useReducedMotion();
  const [period, setPeriod] = React.useState<ReportPeriod>("daily");
  const [orders, setOrders] = React.useState<Order[]>([]);

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(data.orders ?? []);
      }
    })();
  }, []);

  const series = REPORT_DATA[period];
  const baseSalesPaise = orders.reduce((sum, o) => sum + o.totalPaise, 0);
  const scaledSalesPaise = baseSalesPaise * series.multiplier;
  const scaledOrderCount = orders.length * series.multiplier;
  const avgOrderPaise = orders.length
    ? Math.round(baseSalesPaise / orders.length)
    : 0;
  const collectedCount =
    orders.filter((o) => o.status === "collected").length * series.multiplier;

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
    a.download = `theatre-snacks-${period}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell active="reports">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold">Sales reports</h1>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Report period"
              className="glass-chrome inline-flex items-center gap-1 rounded-full border border-white/10 p-1"
            >
              {(["daily", "weekly", "monthly"] as const).map((p) => {
                const active = period === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={[
                      "relative min-h-[36px] rounded-full px-4 text-xs font-semibold capitalize cursor-pointer transition-colors",
                      active ? "text-bg" : "text-muted hover:text-ink",
                    ].join(" ")}
                  >
                    {active && (
                      <motion.span
                        layoutId="report-range-pill"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.01 }
                            : { type: "spring", bounce: 0.12, duration: 0.32 }
                        }
                        className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                      />
                    )}
                    <span className="relative z-10">{p}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={exportCsv}
              className="min-h-[44px] rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-gold cursor-pointer"
            >
              Export CSV
            </button>
          </div>
        </div>

        <StatCards
          variant="plain"
          columns={4}
          stats={
            [
              {
                icon: RiShoppingBasket2Fill,
                label: "Orders",
                value: String(scaledOrderCount),
                delta: period,
                deltaColor: "neutral",
              },
              {
                icon: RiCoinsFill,
                label: "Sales",
                value: formatRupees(scaledSalesPaise),
                delta: "+14.2%",
                deltaColor: "lime",
              },
              {
                icon: RiTicket2Line,
                label: "Average order",
                value: formatRupees(avgOrderPaise),
                delta: "Per ticket",
                deltaColor: "neutral",
              },
              {
                icon: RiCheckDoubleLine,
                label: "Collected",
                value: String(collectedCount),
                delta: "Handed over",
                deltaColor: "lime",
              },
            ] satisfies Stat[]
          }
        />

        <div className="grid gap-4 lg:grid-cols-2">
          <RevenueChartCard
            title={`Revenue (${period})`}
            data={series.revenue}
          />
          <OrdersChartCard
            title={`Orders (${period})`}
            data={series.orders}
          />
        </div>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="font-display text-xl font-bold">Top selling items</h2>
          {topItems.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No orders yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-line/70">
              {topItems.map(([name, count]) => (
                <motion.div
                  key={name}
                  layout
                  transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <span className="font-medium text-ink">{name}</span>
                  <span className="rounded-full bg-surface-elevated px-3 py-0.5 text-xs font-semibold tabular-nums text-gold">
                    {count * series.multiplier} sold
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}

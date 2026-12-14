"use client";

import * as React from "react";
import {
  RiCheckDoubleLine,
  RiCheckLine,
  RiCoinsFill,
  RiFileCopyLine,
  RiShoppingBasket2Fill,
  RiTicket2Line,
} from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatRupees, type Order } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { useTheatreName } from "@/components/CartContext";
import { toast } from "@/components/base/toast/toast";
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
import { Skeleton } from "@/components/base/skeleton/skeleton";

type ReportPeriod = "daily" | "weekly" | "monthly" | "custom";

function toLocalYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function startOfDayMs(ymd: string): number {
  const [y, m, d] = ymd.split("-").map((n) => Number.parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0).getTime();
}

function endOfDayMs(ymd: string): number {
  const [y, m, d] = ymd.split("-").map((n) => Number.parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999).getTime();
}

function formatHourLabel(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (h === 0) return "12 AM";
  if (h < 12) return `${h} AM`;
  if (h === 12) return "12 PM";
  return `${h - 12} PM`;
}

export default function AdminReportsPage() {
  const theatreName = useTheatreName();
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  const [period, setPeriod] = React.useState<ReportPeriod>("daily");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [copied, setCopied] = React.useState(false);
  const lastOrderUpdateRef = React.useRef<number>(0);

  const loadOrders = React.useCallback(async () => {
    try {
      const url =
        lastOrderUpdateRef.current > 0
          ? `/api/orders?since=${lastOrderUpdateRef.current}`
          : "/api/orders";
      const res = await fetch(url, { cache: "no-store" });
      if (res.status === 304) {
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { orders: Order[] };
        const nextOrders = data.orders ?? [];
        setOrders(nextOrders);
        let maxTs = lastOrderUpdateRef.current;
        for (const o of nextOrders) {
          const ts = Date.parse(o.updatedAt);
          if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
        }
        lastOrderUpdateRef.current = maxTs;
      }
    } catch {
      // Ignore transient poll/network errors; next interval retries
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const today = toLocalYmd(new Date());
    setFromDate(today);
    setToDate(today);
    setMounted(true);
    void loadOrders();
    const timer = setInterval(() => {
      if (!document.hidden) void loadOrders();
    }, 10000);
    const onVisible = () => {
      if (!document.hidden) void loadOrders();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadOrders]);

  const { rangeStartMs, rangeEndMs, singleDay } = React.useMemo(() => {
    if (!mounted) {
      return { rangeStartMs: 0, rangeEndMs: 0, singleDay: true };
    }
    const now = new Date();
    const todayYmd = toLocalYmd(now);
    if (period === "daily") {
      return {
        rangeStartMs: startOfDayMs(todayYmd),
        rangeEndMs: endOfDayMs(todayYmd),
        singleDay: true,
      };
    }
    if (period === "weekly") {
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 6,
        0,
        0,
        0,
        0
      );
      return {
        rangeStartMs: start.getTime(),
        rangeEndMs: endOfDayMs(todayYmd),
        singleDay: false,
      };
    }
    if (period === "monthly") {
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 29,
        0,
        0,
        0,
        0
      );
      return {
        rangeStartMs: start.getTime(),
        rangeEndMs: endOfDayMs(todayYmd),
        singleDay: false,
      };
    }
    const safeFrom = fromDate || todayYmd;
    const safeTo = toDate && toDate >= safeFrom ? toDate : safeFrom;
    return {
      rangeStartMs: startOfDayMs(safeFrom),
      rangeEndMs: endOfDayMs(safeTo),
      singleDay: safeFrom === safeTo,
    };
  }, [mounted, period, fromDate, toDate]);

  const validPeriodOrders = React.useMemo(() => {
    if (!mounted) return [];
    return orders.filter((o) => {
      if (
        o.status === "refunded" ||
        o.status === "cancelled" ||
        o.status === "pending_payment"
      ) {
        return false;
      }
      const ts = Date.parse(o.createdAt);
      return Number.isFinite(ts) && ts >= rangeStartMs && ts <= rangeEndMs;
    });
  }, [mounted, orders, rangeStartMs, rangeEndMs]);

  const { revenueSeries, ordersSeries } = React.useMemo<{
    revenueSeries: RevenuePoint[];
    ordersSeries: OrdersPoint[];
  }>(() => {
    if (!mounted) {
      return { revenueSeries: [], ordersSeries: [] };
    }

    if (singleDay) {
      const hours = [10, 12, 14, 16, 18, 20, 22];
      const byHour = new Map<number, { rev: number; cnt: number }>();
      for (const h of hours) byHour.set(h, { rev: 0, cnt: 0 });
      for (const o of validPeriodOrders) {
        const d = new Date(o.createdAt);
        const h = d.getHours();
        const bucket = Math.max(10, Math.min(22, Math.floor(h / 2) * 2));
        const cur = byHour.get(bucket) ?? { rev: 0, cnt: 0 };
        cur.rev += Math.round(o.totalPaise / 100);
        cur.cnt += 1;
        byHour.set(bucket, cur);
      }
      const revPts: RevenuePoint[] = [];
      const ordPts: OrdersPoint[] = [];
      for (const h of hours) {
        const label = formatHourLabel(h);
        const b = byHour.get(h)!;
        revPts.push({ label, current: b.rev, previous: 0 });
        ordPts.push({ label, current: b.cnt, previous: 0 });
      }
      return { revenueSeries: revPts, ordersSeries: ordPts };
    }

    const totalDays = Math.max(
      1,
      Math.round((rangeEndMs - rangeStartMs) / 86_400_000)
    );

    if (totalDays <= 14) {
      const buckets: { ymd: string; label: string; rev: number; cnt: number }[] =
        [];
      const map = new Map<string, (typeof buckets)[number]>();
      for (let i = 0; i < totalDays; i++) {
        const d = new Date(rangeStartMs + i * 86_400_000);
        const ymd = toLocalYmd(d);
        const label = d.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        });
        const entry = { ymd, label, rev: 0, cnt: 0 };
        buckets.push(entry);
        map.set(ymd, entry);
      }
      for (const o of validPeriodOrders) {
        const ymd = toLocalYmd(new Date(o.createdAt));
        const entry = map.get(ymd);
        if (entry) {
          entry.rev += Math.round(o.totalPaise / 100);
          entry.cnt += 1;
        }
      }
      return {
        revenueSeries: buckets.map((b) => ({
          label: b.label,
          current: b.rev,
          previous: 0,
        })),
        ordersSeries: buckets.map((b) => ({
          label: b.label,
          current: b.cnt,
          previous: 0,
        })),
      };
    }

    // Group into 4-5 week buckets for longer ranges
    const weekCount = Math.min(6, Math.ceil(totalDays / 7));
    const weekBuckets = Array.from({ length: weekCount }, (_, idx) => ({
      label: `Week ${idx + 1}`,
      rev: 0,
      cnt: 0,
    }));
    for (const o of validPeriodOrders) {
      const ts = Date.parse(o.createdAt);
      const dayOffset = Math.max(0, Math.floor((ts - rangeStartMs) / 86_400_000));
      const wIdx = Math.min(weekCount - 1, Math.floor(dayOffset / 7));
      weekBuckets[wIdx].rev += Math.round(o.totalPaise / 100);
      weekBuckets[wIdx].cnt += 1;
    }
    return {
      revenueSeries: weekBuckets.map((b) => ({
        label: b.label,
        current: b.rev,
        previous: 0,
      })),
      ordersSeries: weekBuckets.map((b) => ({
        label: b.label,
        current: b.cnt,
        previous: 0,
      })),
    };
  }, [mounted, singleDay, validPeriodOrders, rangeStartMs, rangeEndMs]);

  const totalSalesPaise = validPeriodOrders.reduce(
    (sum, o) => sum + o.totalPaise,
    0
  );
  const orderCount = validPeriodOrders.length;
  const avgOrderPaise = orderCount ? Math.round(totalSalesPaise / orderCount) : 0;
  const collectedCount = validPeriodOrders.filter(
    (o) => o.status === "collected"
  ).length;

  const topItems = React.useMemo(() => {
    const map = new Map<string, { qty: number; revenuePaise: number }>();
    for (const o of validPeriodOrders) {
      for (const item of o.items) {
        const cur = map.get(item.name) ?? { qty: 0, revenuePaise: 0 };
        cur.qty += item.quantity;
        cur.revenuePaise += item.lineTotalPaise;
        map.set(item.name, cur);
      }
    }
    return Array.from(map.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [validPeriodOrders]);

  const periodLabel =
    period === "custom"
      ? fromDate === toDate
        ? fromDate || "Selected day"
        : `${fromDate} to ${toDate}`
      : period;

  const csvCell = (val: string | number) => {
    const raw = String(val ?? "");
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const exportCsv = () => {
    const rows = [
      [
        "Token",
        "Name",
        "Screen",
        "Seat",
        "Items",
        "Payment Ref",
        "Status",
        "Date",
        "Total (INR)",
      ].join(","),
      ...validPeriodOrders.map((o) =>
        [
          csvCell(o.token),
          csvCell(o.customerName),
          csvCell(o.screenNumber),
          csvCell(o.seatNumber),
          csvCell(o.items.map((i) => `${i.quantity}x ${i.name}`).join("; ")),
          csvCell(o.upiRef ?? ""),
          csvCell(o.status),
          csvCell(toLocalYmd(new Date(o.createdAt))),
          csvCell((o.totalPaise / 100).toFixed(2)),
        ].join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `theatre-snacks-${period === "custom" ? `${fromDate}-to-${toDate}` : period}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySummary = async () => {
    const refundedPaise = orders
      .filter((o) => {
        if (o.status !== "refunded") return false;
        const ts = Date.parse(o.createdAt);
        return Number.isFinite(ts) && ts >= rangeStartMs && ts <= rangeEndMs;
      })
      .reduce((sum, o) => sum + o.totalPaise, 0);

    const screenRevenue = new Map<number, number>();
    for (const o of validPeriodOrders) {
      screenRevenue.set(
        o.screenNumber,
        (screenRevenue.get(o.screenNumber) ?? 0) + o.totalPaise
      );
    }
    let topScreen: { num: number; rev: number } | null = null;
    for (const [num, rev] of screenRevenue.entries()) {
      if (!topScreen || rev > topScreen.rev) topScreen = { num, rev };
    }
    const topSnack = topItems[0];
    const lines = [
      `*${theatreName} — Sales Report (${periodLabel})*`,
      `Net Revenue: ${formatRupees(totalSalesPaise)}`,
      `Paid Orders: ${orderCount} (Collected: ${collectedCount}, AOV: ${formatRupees(avgOrderPaise)})`,
      `Refunds: ${formatRupees(refundedPaise)}`,
      topScreen
        ? `Top Screen: Screen ${topScreen.num} (${formatRupees(topScreen.rev)})`
        : "Top Screen: No sales yet",
      topSnack
        ? `Top Snack: ${topSnack.name} (${topSnack.qty} sold · ${formatRupees(topSnack.revenuePaise)})`
        : "Top Snack: No sales yet",
    ];
    const text = lines.join("\n");
    let didCopy = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        didCopy = true;
      } catch {
        didCopy = false;
      }
    }
    if (!didCopy) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        didCopy = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        didCopy = false;
      }
    }
    if (didCopy) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Could not copy summary to clipboard");
    }
  };

  return (
    <AdminShell active="reports">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">Sales reports</h1>
            <p className="mt-0.5 text-xs text-muted">
              Live totals, charts, and top items calculated from real orders.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Report period"
              className="glass-chrome inline-flex flex-wrap items-center gap-1 rounded-full border border-white/10 p-1"
            >
              {(["daily", "weekly", "monthly", "custom"] as const).map((p) => {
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
              onClick={() => void copySummary()}
              disabled={loading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold transition-transform hover:border-gold active:scale-[0.97] cursor-pointer disabled:opacity-50"
            >
              {copied ? (
                <>
                  <RiCheckLine className="size-4 text-ok" aria-hidden="true" />
                  <span>Copied for WhatsApp</span>
                </>
              ) : (
                <>
                  <RiFileCopyLine className="size-4 text-gold" aria-hidden="true" />
                  <span>Share summary</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={exportCsv}
              className="min-h-[44px] rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold transition-transform hover:border-gold active:scale-[0.97] cursor-pointer"
            >
              Export CSV
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {period === "custom" && (
            <motion.div
              key="custom-date-range"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, y: -4 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { height: "auto", opacity: 1, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, y: -4 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: "spring", bounce: 0, duration: 0.28 }
              }
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-gold/40 bg-surface p-4 text-xs">
                <label className="block font-semibold text-muted">
                  From date
                  <input
                    type="date"
                    value={fromDate}
                    max={toDate || undefined}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFromDate(val);
                      if (toDate && val > toDate) setToDate(val);
                    }}
                    className="mt-1 block h-10 rounded-lg border border-line bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold"
                  />
                </label>
                <label className="block font-semibold text-muted">
                  To date
                  <input
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(e) => setToDate(e.target.value)}
                    className="mt-1 block h-10 rounded-lg border border-line bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold"
                  />
                </label>
                <p className="pb-2 text-xs text-muted">
                  Pick the same date in both fields for a single day, or a
                  start and end date for a range.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <StatCards
          variant="plain"
          columns={4}
          stats={
            [
              {
                icon: RiShoppingBasket2Fill,
                label: "Orders",
                value: mounted && !(loading && orders.length === 0) ? String(orderCount) : "—",
                delta: periodLabel,
                deltaColor: "neutral",
              },
              {
                icon: RiCoinsFill,
                label: "Sales",
                value: mounted && !(loading && orders.length === 0) ? formatRupees(totalSalesPaise) : "—",
                delta: singleDay ? "Single day" : "Selected range",
                deltaColor: totalSalesPaise > 0 ? "lime" : "neutral",
              },
              {
                icon: RiTicket2Line,
                label: "Average order",
                value: mounted && !(loading && orders.length === 0) ? formatRupees(avgOrderPaise) : "—",
                delta: "Per ticket",
                deltaColor: "neutral",
              },
              {
                icon: RiCheckDoubleLine,
                label: "Collected",
                value: mounted && !(loading && orders.length === 0) ? String(collectedCount) : "—",
                delta: "Handed over",
                deltaColor: collectedCount > 0 ? "lime" : "neutral",
              },
            ] satisfies Stat[]
          }
        />

        {!mounted || (loading && orders.length === 0) ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading sales charts"
            className="grid gap-4 lg:grid-cols-2"
          >
            {Array.from({ length: 2 }).map((_, idx) => (
              <div
                key={`chart-skel-${idx}`}
                className="rounded-2xl border border-line bg-surface p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <Skeleton shape="text" className="h-5 w-36" />
                  <Skeleton shape="text" className="h-4 w-16" />
                </div>
                <Skeleton shape="rect" className="h-52 w-full" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <RevenueChartCard
              title={`Revenue (${periodLabel})`}
              data={revenueSeries}
            />
            <OrdersChartCard
              title={`Orders (${periodLabel})`}
              data={ordersSeries}
            />
          </div>
        )}

        <section
          aria-busy={!mounted || (loading && orders.length === 0)}
          className="rounded-2xl border border-line bg-surface p-5"
        >
          <h2 className="font-display text-xl font-bold">Top selling items</h2>
          {!mounted || (loading && orders.length === 0) ? (
            <div className="mt-3 divide-y divide-line/70">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={`top-item-skel-${idx}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <Skeleton shape="text" className="h-4 w-40" />
                  <div className="flex items-center gap-2.5">
                    <Skeleton shape="text" className="h-4 w-14" />
                    <Skeleton shape="rect" className="h-6 w-16 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : topItems.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No orders in this selected period.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-line/70">
              {topItems.map((item) => (
                <motion.div
                  key={item.name}
                  layout
                  transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <span className="font-medium text-ink">{item.name}</span>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold tabular-nums text-ink">
                      {formatRupees(item.revenuePaise)}
                    </span>
                    <span className="rounded-full bg-surface-elevated px-3 py-0.5 text-xs font-semibold tabular-nums text-gold">
                      {item.qty} sold
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}

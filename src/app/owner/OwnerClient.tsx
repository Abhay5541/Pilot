"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  RiCheckDoubleLine,
  RiCoinsFill,
  RiLogoutBoxRLine,
  RiMovie2Line,
  RiShoppingBasket2Fill,
  RiTicket2Line,
} from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  formatRupees,
  type OwnerRange,
  type OwnerSummary,
} from "@/lib/types";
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
import {
  ScreenDonutCard,
  type ScreenShareItem,
} from "@/components/application/dashboard/screen-donut-card";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { BrandMark } from "@/components/BrandMark";
import { subscribeToTables } from "@/lib/realtime";

const RANGE_OPTIONS: Array<{ id: OwnerRange; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "custom", label: "Custom" },
];

function getIstTodayYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

function formatRangeSubtitle(
  range: OwnerRange,
  fromDate: string,
  toDate: string
): string {
  if (range === "today") return "Today at the theatre";
  if (range === "7d") return "Last 7 days at the theatre";
  if (range === "30d") return "Last 30 days at the theatre";
  if (!fromDate) return "Custom range at the theatre";
  const fmt = (ymd: string) => {
    const ms = Date.parse(`${ymd}T00:00:00+05:30`);
    if (!Number.isFinite(ms)) return ymd;
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
    }).format(new Date(ms));
  };
  return !toDate || fromDate === toDate
    ? `${fmt(fromDate)} at the theatre`
    : `${fmt(fromDate)} – ${fmt(toDate)} at the theatre`;
}

const subscribeNoop = () => () => {};

function getIstGreeting(): string {
  const istHour = new Date(Date.now() + 5.5 * 60 * 60 * 1000).getUTCHours();
  if (istHour >= 5 && istHour < 12) return "Good morning";
  if (istHour >= 12 && istHour < 17) return "Good afternoon";
  return "Good evening";
}

export function OwnerClient({
  initialSummary = null,
}: {
  initialSummary?: OwnerSummary | null;
}) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const greeting = React.useSyncExternalStore(
    subscribeNoop,
    getIstGreeting,
    () => "Welcome back"
  );
  const [range, setRange] = React.useState<OwnerRange>("today");
  const [todayYmd, setTodayYmd] = React.useState<string>("");
  const [fromDate, setFromDate] = React.useState<string>("");
  const [toDate, setToDate] = React.useState<string>("");
  React.useEffect(() => {
    const today = getIstTodayYmd();
    setTodayYmd(today);
    setFromDate((prev) => prev || today);
    setToDate((prev) => prev || today);
  }, []);

  const [summary, setSummary] = React.useState<OwnerSummary | null>(
    initialSummary
  );
  const [loading, setLoading] = React.useState(!initialSummary);
  const [error, setError] = React.useState<string | null>(null);
  const inFlightRef = React.useRef(false);
  const lastUpdatedRef = React.useRef<number>(
    initialSummary?.generatedAt ? Date.parse(initialSummary.generatedAt) || 0 : 0
  );
  const usedInitialRef = React.useRef(Boolean(initialSummary));
  const activeKey =
    range === "custom" ? `custom:${fromDate}:${toDate}` : range;
  const activeKeyRef = React.useRef<string>(activeKey);
  React.useEffect(() => {
    activeKeyRef.current = activeKey;
  }, [activeKey]);

  const loadSummary = React.useCallback(
    async (
      targetRange: OwnerRange,
      targetFrom: string,
      targetTo: string,
      forceFull = false
    ) => {
      const requestKey =
        targetRange === "custom"
          ? `custom:${targetFrom}:${targetTo}`
          : targetRange;
      if (forceFull) {
        lastUpdatedRef.current = 0;
      } else if (inFlightRef.current) {
        return;
      }

      inFlightRef.current = true;
      setError(null);
      let redirecting = false;
      try {
        const params = new URLSearchParams({ range: targetRange });
        if (targetRange === "custom") {
          if (targetFrom) params.set("from", targetFrom);
          if (targetTo) params.set("to", targetTo);
        }
        if (!forceFull && lastUpdatedRef.current > 0) {
          params.set("since", String(lastUpdatedRef.current));
        }
        const res = await fetch(`/api/owner/summary?${params.toString()}`, {
          cache: "no-store",
        });
        if (requestKey !== activeKeyRef.current) return;
        if (res.status === 401 || res.status === 403) {
          redirecting = true;
          router.replace("/owner/login");
          return;
        }
        if (res.status === 304) {
          return;
        }
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ?? "Could not load summary. Please retry.");
          return;
        }
        const data = (await res.json()) as {
          summary: OwnerSummary;
          lastUpdatedMs?: number;
        };
        if (requestKey !== activeKeyRef.current) return;
        setSummary(data.summary);
        if (typeof data.lastUpdatedMs === "number" && data.lastUpdatedMs > 0) {
          lastUpdatedRef.current = data.lastUpdatedMs;
        }
      } catch {
        if (requestKey === activeKeyRef.current) {
          setError("Network issue while loading summary. Please retry.");
        }
      } finally {
        inFlightRef.current = false;
        if (!redirecting) {
          setLoading(false);
        }
      }
    },
    [router]
  );

  React.useEffect(() => {
    if (usedInitialRef.current && activeKey === "today") {
      usedInitialRef.current = false;
    } else {
      void loadSummary(range, fromDate, toDate, true);
    }
    const unsubscribeRealtime = subscribeToTables(
      ["orders", "menu_items", "screens", "shows"],
      () => {
        if (!document.hidden) void loadSummary(range, fromDate, toDate);
      }
    );
    const timer = setInterval(() => {
      if (!document.hidden) void loadSummary(range, fromDate, toDate);
    }, 15000);
    const onVisible = () => {
      if (!document.hidden) void loadSummary(range, fromDate, toDate);
    };
    const onOnline = () => void loadSummary(range, fromDate, toDate);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      unsubscribeRealtime();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, loadSummary]);

  const handleLogout = async () => {
    try {
      await fetch("/api/logout?role=owner", { method: "POST" });
    } catch {
      // Redirect even if logout request fails offline
    } finally {
      router.replace("/owner/login");
    }
  };

  const stats: Stat[] = React.useMemo(() => {
    if (!summary) {
      return [
        {
          label: "Net revenue",
          value: "—",
          delta: "Syncing...",
          deltaColor: "neutral",
          iconTone: "gold",
          icon: RiCoinsFill,
        },
        {
          label: "Paid orders",
          value: "—",
          delta: "Syncing...",
          deltaColor: "neutral",
          iconTone: "ok",
          icon: RiCheckDoubleLine,
        },
        {
          label: "Avg. order value",
          value: "—",
          delta: "Syncing...",
          deltaColor: "neutral",
          iconTone: "gold",
          icon: RiShoppingBasket2Fill,
        },
        {
          label: "Refunds & alerts",
          value: "—",
          delta: "Syncing...",
          deltaColor: "neutral",
          iconTone: "neutral",
          icon: RiTicket2Line,
        },
      ];
    }
    const deltaLabel =
      summary.revenueDeltaPct !== null
        ? `${summary.revenueDeltaPct >= 0 ? "+" : ""}${summary.revenueDeltaPct}% vs yesterday`
        : summary.netRevenuePaise === 0
          ? "Awaiting orders"
          : `Gross ${formatRupees(summary.grossRevenuePaise)}`;
    const pickupRate =
      summary.paidOrderCount > 0
        ? Math.round((summary.collectedCount / summary.paidOrderCount) * 100)
        : 0;
    const trendLabels = summary.trend.map((pt) => pt.label);
    const revSeries = summary.trend.map((pt) => Math.round(pt.revenuePaise / 100));
    const ordSeries = summary.trend.map((pt) => pt.orders);
    const aovSeries = summary.trend.map((pt) =>
      pt.orders > 0 ? Math.round(pt.revenuePaise / 100 / pt.orders) : 0
    );
    return [
      {
        label: "Net revenue",
        value: formatRupees(summary.netRevenuePaise),
        delta: deltaLabel,
        deltaColor:
          summary.revenueDeltaPct === null
            ? "neutral"
            : summary.revenueDeltaPct >= 0
              ? "lime"
              : "rose",
        iconTone: "gold",
        icon: RiCoinsFill,
        series: revSeries,
        seriesLabels: trendLabels,
        format: (v: number) => `₹${v.toLocaleString("en-IN")}`,
      },
      {
        label: "Paid orders",
        value: String(summary.paidOrderCount),
        delta: `${summary.collectedCount} collected · ${pickupRate}%`,
        deltaColor: "lime",
        iconTone: "ok",
        icon: RiCheckDoubleLine,
        series: ordSeries,
        seriesLabels: trendLabels,
      },
      {
        label: "Avg. order value",
        value: formatRupees(summary.aovPaise),
        delta:
          summary.paidOrderCount > 0
            ? `Across ${summary.paidOrderCount} order${summary.paidOrderCount === 1 ? "" : "s"}`
            : "No paid orders yet",
        deltaColor: "neutral",
        iconTone: "gold",
        icon: RiShoppingBasket2Fill,
        series: aovSeries,
        seriesLabels: trendLabels,
        format: (v: number) => `₹${v.toLocaleString("en-IN")}`,
      },
      {
        label: "Refunds & alerts",
        value: formatRupees(summary.refundedPaise),
        delta:
          summary.refundRequestedCount > 0
            ? `${summary.refundRequestedCount} pending refund`
            : `${summary.uncollectedReadyCount} waiting pickup`,
        deltaColor: summary.refundRequestedCount > 0 ? "rose" : "neutral",
        iconTone:
          summary.refundRequestedCount > 0 || summary.refundedPaise > 0
            ? "danger"
            : "neutral",
        icon: RiTicket2Line,
      },
    ];
  }, [summary]);

  const screenShareItems: ScreenShareItem[] = React.useMemo(() => {
    if (!summary) return [];
    return summary.byScreen.map((s) => ({
      label: `Screen ${s.screenNumber}`,
      orders: s.orders,
      revenuePaise: s.revenuePaise,
    }));
  }, [summary]);

  const revenueSeries: RevenuePoint[] = React.useMemo(() => {
    if (!summary) return [];
    return summary.trend.map((pt) => ({
      label: pt.label,
      current: Math.round(pt.revenuePaise / 100),
      previous: 0,
    }));
  }, [summary]);

  const ordersSeries: OrdersPoint[] = React.useMemo(() => {
    if (!summary) return [];
    return summary.trend.map((pt) => ({
      label: pt.label,
      current: pt.orders,
      previous: 0,
    }));
  }, [summary]);

  const maxScreenRevenue = React.useMemo(() => {
    if (!summary || summary.byScreen.length === 0) return 1;
    return Math.max(1, ...summary.byScreen.map((s) => s.revenuePaise));
  }, [summary]);

  return (
    <div className="relative min-h-dvh bg-bg text-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--color-gold)_8%,transparent)_0%,transparent_70%)]"
      />
      {/* Top Navbar matching StaffHeader & Customer Header */}
      <header className="w-full px-4 pt-3">
        <div className="glass-chrome mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/10 p-3">
          <BrandMark
            theatreName={summary?.theatreName ?? "THEATRE"}
            roleBadge="OWNER"
            description="Owner Overview"
          />

          <div className="flex items-center gap-2.5">
            {summary && (
              <span
                className={
                  summary.pauseAllOrdering
                    ? "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-danger/15 px-3 text-xs font-bold text-danger"
                    : summary.activeScreensCount > 0
                      ? "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-ok/15 px-3 text-xs font-bold text-ok"
                      : "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-bold text-muted"
                }
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {summary.pauseAllOrdering
                  ? "Paused"
                  : `${summary.activeScreensCount}/${summary.totalScreensCount} Live`}
              </span>
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-surface/80 px-3.5 text-xs font-semibold text-muted transition-all hover:border-white/20 hover:text-ink active:scale-[0.97] cursor-pointer"
            >
              <RiLogoutBoxRLine className="size-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Greeting + Period Selector Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {greeting}
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              {formatRangeSubtitle(range, fromDate, toDate)}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Summary time range"
            className="grid w-full grid-cols-4 rounded-full border border-white/[0.08] bg-surface p-1 sm:inline-flex sm:w-auto"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(opt.id)}
                  className={`relative min-h-[44px] rounded-full px-2 text-center text-xs font-bold transition-colors cursor-pointer sm:px-4 ${
                    active ? "text-bg" : "text-muted hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="owner-range-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 32 }
                      }
                      className="absolute inset-0 rounded-full bg-gold"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom date range drawer */}
        <AnimatePresence initial={false}>
          {range === "custom" && (
            <motion.div
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, y: -4 }
              }
              animate={{ height: "auto", opacity: 1, y: 0 }}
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
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-gold/40 bg-surface p-4 text-xs sm:flex sm:flex-wrap sm:items-end">
                <label className="block w-full font-semibold text-muted sm:w-auto">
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
                    className="mt-1 block min-h-[44px] w-full rounded-xl border border-white/10 bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold sm:w-auto"
                  />
                </label>
                <label className="block w-full font-semibold text-muted sm:w-auto">
                  To date
                  <input
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    max={todayYmd || undefined}
                    onChange={(e) => setToDate(e.target.value)}
                    className="mt-1 block min-h-[44px] w-full rounded-xl border border-white/10 bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold sm:w-auto"
                  />
                </label>
                <p className="text-xs text-muted sm:pb-2.5">
                  Pick the same date in both fields for a single day, or a start
                  and end date for a range (up to 90 days).
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger bg-danger/15 px-4 py-3 text-sm text-ink"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadSummary(range, fromDate, toDate, true)}
              className="min-h-[44px] rounded-full bg-gold px-4 text-xs font-bold text-bg cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading && !summary ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading owner summary"
            className="space-y-6"
          >
            <StatCards variant="sparkline" chart="bars" columns={4} stats={stats} />
            <div className="grid gap-5 lg:grid-cols-12">
              <Skeleton shape="rect" className="h-[344px] w-full rounded-2xl lg:col-span-7" />
              <Skeleton shape="rect" className="h-[344px] w-full rounded-2xl lg:col-span-5" />
            </div>
          </div>
        ) : !summary ? (
          error ? null : (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/[0.07] bg-surface p-6 text-center text-sm text-muted">
              <span>Unable to load summary data right now.</span>
              <button
                type="button"
                onClick={() => void loadSummary(range, fromDate, toDate, true)}
                className="min-h-[44px] rounded-full bg-gold px-5 text-xs font-bold text-bg cursor-pointer"
              >
                Retry
              </button>
            </div>
          )
        ) : (
          <>
            {/* 4 Clean Executive KPIs with Sparklines */}
            <StatCards variant="sparkline" chart="bars" columns={4} stats={stats} />

            {/* Bento Row 1: Wide Revenue Hero + Screen Revenue Donut */}
            <div className="grid gap-5 lg:grid-cols-12">
              <RevenueChartCard
                className="border border-white/[0.07] lg:col-span-7"
                data={revenueSeries}
                showComparison={false}
                currentLabel={
                  range === "today"
                    ? "Today"
                    : range === "7d"
                      ? "Last 7 days"
                      : range === "30d"
                        ? "Last 30 days"
                        : "Selected"
                }
                previousLabel={range === "today" ? "Yesterday" : "Prior period"}
              />
              <ScreenDonutCard
                className="lg:col-span-5"
                items={screenShareItems}
              />
            </div>

            {/* Bento Row 2: Orders Volume + Screens & Shows */}
            <div className="grid gap-5 lg:grid-cols-12">
              <OrdersChartCard
                className="border border-white/[0.07] lg:col-span-5"
                data={ordersSeries}
                showComparison={false}
                currentLabel={
                  range === "today"
                    ? "Today"
                    : range === "7d"
                      ? "Last 7 days"
                      : range === "30d"
                        ? "Last 30 days"
                        : "Selected"
                }
                previousLabel={range === "today" ? "Yesterday" : "Prior period"}
              />

              {/* Screens & Shows (Sales per screen + running/upcoming shows + per-show revenue) */}
              <section className="space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">
                  Screens &amp; shows
                </h2>
                <span className="text-xs text-muted">
                  Live schedule &amp; revenue per show
                </span>
              </div>

              {summary.byScreen.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-surface px-4 py-4 text-sm text-muted">
                  <RiMovie2Line
                    className="size-4 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                  <span>Screens will appear here once added in Settings.</span>
                </div>
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  {summary.byScreen.map((s, idx) => {
                    const pct = Math.round(
                      (s.revenuePaise / maxScreenRevenue) * 100
                    );
                    return (
                      <motion.article
                        key={s.screenNumber}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 8 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          type: "spring",
                          bounce: 0,
                          duration: 0.3,
                          delay: prefersReducedMotion ? 0 : idx * 0.04,
                        }}
                        className="flex min-w-0 flex-col gap-4 rounded-2xl border border-white/[0.07] bg-surface p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <h3 className="text-base font-bold text-ink">
                              Screen {s.screenNumber}
                            </h3>
                            <span
                              className={
                                s.orderingOpen
                                  ? "inline-flex items-center gap-1 rounded-full bg-ok/15 px-2.5 py-0.5 text-[11px] font-bold text-ok"
                                  : "inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-muted"
                              }
                            >
                              {s.orderingOpen ? "Ordering open" : "Closed"}
                            </span>
                          </div>
                          <span className="text-sm tabular-nums text-muted">
                            {s.orders} order{s.orders === 1 ? "" : "s"} ·{" "}
                            <strong className="text-gold">
                              {formatRupees(s.revenuePaise)}
                            </strong>
                          </span>
                        </div>

                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
                          <div
                            className="h-full rounded-full bg-gold transition-[width] duration-500"
                            style={{
                              width: `${Math.max(pct, s.orders > 0 ? 4 : 0)}%`,
                            }}
                          />
                        </div>

                        {s.shows.length === 0 ? (
                          <p className="rounded-xl border border-white/[0.05] bg-bg/50 px-3.5 py-2.5 text-xs text-muted">
                            No shows scheduled for this screen yet.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {s.shows.map((sh, showIdx) => (
                              <div
                                key={sh.showId ?? `${sh.movieName}-${showIdx}`}
                                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-bg/60 px-3.5 py-2.5 text-xs"
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={
                                        sh.status === "running"
                                          ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-[10px] font-bold text-ok"
                                          : sh.status === "upcoming"
                                            ? "inline-flex shrink-0 items-center rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold"
                                            : "inline-flex shrink-0 items-center rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-muted"
                                      }
                                    >
                                      {sh.status === "running"
                                        ? "Running"
                                        : sh.status === "upcoming"
                                          ? "Upcoming"
                                          : sh.status === "ended"
                                            ? "Ended"
                                            : "Other"}
                                    </span>
                                    <span className="truncate font-semibold text-ink">
                                      {sh.movieName}
                                    </span>
                                  </div>
                                  {sh.startTime && (
                                    <p className="text-[11px] text-muted">
                                      Show {sh.startTime}
                                    </p>
                                  )}
                                </div>

                                <span className="shrink-0 tabular-nums text-muted">
                                  {sh.orders} ·{" "}
                                  <strong className="text-gold">
                                    {formatRupees(sh.revenuePaise)}
                                  </strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.article>
                    );
                  })}
                </div>
              )}
            </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

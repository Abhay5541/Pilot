"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  RiAlertLine,
  RiCheckDoubleLine,
  RiCheckLine,
  RiCoinsFill,
  RiFileCopyLine,
  RiHistoryLine,
  RiLogoutBoxRLine,
  RiMovie2Line,
  RiRefreshLine,
  RiRestaurantLine,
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
import { Skeleton } from "@/components/base/skeleton/skeleton";

const RANGE_OPTIONS: Array<{ id: OwnerRange; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
];

function formatAuditTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(ms));
}

function formatAuditLabel(action: string): string {
  return action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function OwnerDashboardPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [range, setRange] = React.useState<OwnerRange>("today");
  const [summary, setSummary] = React.useState<OwnerSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);

  const loadSummary = React.useCallback(
    async (targetRange: OwnerRange, manual = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (manual) setRefreshing(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/owner/summary?range=${encodeURIComponent(targetRange)}`,
          { cache: "no-store", signal: controller.signal }
        );
        if (res.status === 401 || res.status === 403) {
          router.replace("/owner/login");
          return;
        }
        if (!res.ok) {
          setError("Could not load executive summary. Please retry.");
          return;
        }
        const data = (await res.json()) as { summary: OwnerSummary };
        setSummary(data.summary);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError("Network issue while loading summary. Please retry.");
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [router]
  );

  React.useEffect(() => {
    void loadSummary(range);
    const timer = setInterval(() => {
      if (!document.hidden) void loadSummary(range);
    }, 15000);
    const onVisible = () => {
      if (!document.hidden) void loadSummary(range);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      abortRef.current?.abort();
    };
  }, [range, loadSummary]);

  const handleLogout = async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch {
      // Redirect even if logout request fails offline
    } finally {
      router.replace("/owner/login");
    }
  };

  const handleCopySummary = async () => {
    if (!summary) return;
    const rangeLabel =
      summary.range === "today"
        ? "Today"
        : summary.range === "7d"
          ? "Last 7 Days"
          : "Last 30 Days";
    const topScreen = summary.byScreen.reduce(
      (best, cur) => (cur.revenuePaise > best.revenuePaise ? cur : best),
      summary.byScreen[0] ?? { screenNumber: 1, revenuePaise: 0, orders: 0 }
    );
    const topSnack = summary.topItems[0];
    const lines = [
      `*${summary.theatreName} — Owner Summary (${rangeLabel})*`,
      `Net Revenue: ${formatRupees(summary.netRevenuePaise)}`,
      `Gross Sales: ${formatRupees(summary.grossRevenuePaise)} | Refunds: ${formatRupees(summary.refundedPaise)}`,
      `Paid Orders: ${summary.paidOrderCount} (Collected: ${summary.collectedCount}, AOV: ${formatRupees(summary.aovPaise)})`,
      `Top Screen: Screen ${topScreen.screenNumber} (${formatRupees(topScreen.revenuePaise)})`,
      topSnack
        ? `Top Snack: ${topSnack.name} (${topSnack.quantity} sold · ${formatRupees(topSnack.revenuePaise)})`
        : "Top Snack: No sales yet",
      `Alerts: ${summary.refundRequestedCount} pending refunds · ${summary.soldOutCount} sold out · ${summary.lowStockCount} low stock`,
    ];
    const text = lines.join("\n");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const stats: Stat[] = React.useMemo(() => {
    if (!summary) return [];
    const deltaLabel =
      summary.revenueDeltaPct !== null
        ? `${summary.revenueDeltaPct >= 0 ? "+" : ""}${summary.revenueDeltaPct}% vs yesterday`
        : `Gross ${formatRupees(summary.grossRevenuePaise)}`;
    const pickupRate =
      summary.paidOrderCount > 0
        ? Math.round((summary.collectedCount / summary.paidOrderCount) * 100)
        : 0;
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
        icon: RiCoinsFill,
      },
      {
        label: "Paid orders",
        value: String(summary.paidOrderCount),
        delta: `${summary.collectedCount} collected · ${pickupRate}%`,
        deltaColor: "lime",
        icon: RiCheckDoubleLine,
      },
      {
        label: "Avg. order value",
        value: formatRupees(summary.aovPaise),
        delta: `${summary.cancelledCount} expired/cancelled`,
        deltaColor: "neutral",
        icon: RiShoppingBasket2Fill,
      },
      {
        label: "Refunds & alerts",
        value: formatRupees(summary.refundedPaise),
        delta:
          summary.refundRequestedCount > 0
            ? `${summary.refundRequestedCount} pending refund`
            : `${summary.uncollectedReadyCount} waiting pickup`,
        deltaColor: summary.refundRequestedCount > 0 ? "rose" : "neutral",
        icon: RiTicket2Line,
      },
    ];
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
    <div className="min-h-dvh bg-bg text-ink">
      <header className="glass-chrome sticky top-0 z-30 border-b border-white/[0.08]">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gold">
                {summary?.theatreName ?? "Theatre Owner"}
              </span>
              {summary && (
                <span
                  className={
                    summary.pauseAllOrdering
                      ? "inline-flex items-center gap-1 rounded-full bg-danger/15 px-2 py-0.5 text-[10px] font-bold text-danger"
                      : summary.activeScreensCount > 0
                        ? "inline-flex items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-[10px] font-bold text-ok"
                        : "inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-muted"
                  }
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {summary.pauseAllOrdering
                    ? "Paused"
                    : `${summary.activeScreensCount}/${summary.totalScreensCount} Live`}
                </span>
              )}
            </div>
            <h1 className="font-display truncate text-2xl font-bold tracking-wide sm:text-3xl">
              OWNER EXECUTIVE VIEW
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSummary(range, true)}
              disabled={refreshing}
              aria-label="Refresh summary"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-surface px-3 text-xs font-semibold text-ink transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50"
            >
              <RiRefreshLine
                className={`size-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-surface px-3 text-xs font-semibold text-muted transition-colors hover:text-ink active:scale-[0.97] cursor-pointer"
            >
              <RiLogoutBoxRLine className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Controls Row: Period Pills + Copy Nightly Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Summary time range"
            className="inline-flex rounded-full border border-white/[0.08] bg-surface p-1"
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
                  className={`relative min-h-[40px] rounded-full px-4 text-xs font-bold transition-colors cursor-pointer ${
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

          <button
            type="button"
            disabled={!summary}
            onClick={() => void handleCopySummary()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/10 bg-surface px-4 text-xs font-bold text-ink transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50"
          >
            <AnimatePresence mode="wait" initial={false}>
              {copied ? (
                <motion.span
                  key="copied"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="inline-flex items-center gap-1.5 text-ok"
                >
                  <RiCheckLine className="size-4" aria-hidden="true" />
                  Copied Summary
                </motion.span>
              ) : (
                <motion.span
                  key="copy"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <RiFileCopyLine className="size-4 text-gold" aria-hidden="true" />
                  Copy Nightly Summary
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger bg-danger/15 px-4 py-3 text-sm text-ink"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadSummary(range, true)}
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="space-y-3 rounded-2xl border border-white/[0.07] bg-surface p-5"
                >
                  <Skeleton shape="text" className="h-4 w-24" />
                  <Skeleton shape="text" className="h-8 w-28" />
                  <Skeleton shape="text" className="h-3 w-32" />
                </div>
              ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <Skeleton shape="rect" className="h-72 w-full rounded-2xl" />
              <Skeleton shape="rect" className="h-72 w-full rounded-2xl" />
            </div>
          </div>
        ) : !summary ? (
          <div className="rounded-2xl border border-white/[0.07] bg-surface p-6 text-center text-sm text-muted">
            Unable to load summary data right now.
          </div>
        ) : (
          <>
            {/* Executive KPIs */}
            <StatCards variant="plain" columns={4} stats={stats} />

            {/* Stock & Leakage Alert Strip */}
            {(summary.refundRequestedCount > 0 ||
              summary.soldOutCount > 0 ||
              summary.lowStockCount > 0) && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.08] bg-surface px-4 py-3 text-xs">
                <RiAlertLine
                  className="size-4 shrink-0 text-gold"
                  aria-hidden="true"
                />
                <span className="font-semibold text-ink">Attention:</span>
                {summary.refundRequestedCount > 0 && (
                  <span className="rounded-full bg-danger/15 px-2.5 py-1 font-semibold text-danger">
                    {summary.refundRequestedCount} pending refund
                    {summary.refundRequestedCount > 1 ? "s" : ""}
                  </span>
                )}
                {summary.soldOutCount > 0 && (
                  <span className="rounded-full bg-danger/15 px-2.5 py-1 font-semibold text-danger">
                    {summary.soldOutCount} sold-out item
                    {summary.soldOutCount > 1 ? "s" : ""}
                  </span>
                )}
                {summary.lowStockCount > 0 && (
                  <span className="rounded-full bg-gold/15 px-2.5 py-1 font-semibold text-gold">
                    {summary.lowStockCount} low-stock item
                    {summary.lowStockCount > 1 ? "s" : ""}
                  </span>
                )}
              </div>
            )}

            {/* Revenue & Order Volume Charts */}
            <div className="grid gap-5 lg:grid-cols-2">
              <RevenueChartCard data={revenueSeries} />
              <OrdersChartCard data={ordersSeries} />
            </div>

            {/* Screen & Movie Breakdown */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/[0.07] bg-surface p-5">
                <h2 className="font-display text-lg font-bold tracking-wide text-ink">
                  SCREEN PERFORMANCE
                </h2>
                <div className="mt-4 space-y-3.5">
                  {summary.byScreen.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-bg/50 px-3.5 py-3 text-sm text-muted">
                      <RiMovie2Line className="size-4 shrink-0 text-muted" aria-hidden="true" />
                      <span>Screens will appear here once added in Settings.</span>
                    </div>
                  ) : (
                    summary.byScreen.map((s) => {
                      const pct = Math.round(
                        (s.revenuePaise / maxScreenRevenue) * 100
                      );
                      return (
                        <div key={s.screenNumber} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-ink">
                              Screen {s.screenNumber}
                            </span>
                            <span className="tabular-nums text-muted">
                              {s.orders} orders ·{" "}
                              <strong className="text-gold">
                                {formatRupees(s.revenuePaise)}
                              </strong>
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-bg">
                            <div
                              className="h-full rounded-full bg-gold transition-[width] duration-500"
                              style={{ width: `${Math.max(pct, s.orders > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-white/[0.07] bg-surface p-5">
                <h2 className="font-display text-lg font-bold tracking-wide text-ink">
                  BY MOVIE / SHOW
                </h2>
                <div className="mt-4 space-y-3">
                  {summary.byMovie.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-bg/50 px-3.5 py-3 text-sm text-muted">
                      <RiMovie2Line className="size-4 shrink-0 text-muted" aria-hidden="true" />
                      <span>Showtime snack sales will appear here once orders arrive.</span>
                    </div>
                  ) : (
                    summary.byMovie.map((m) => (
                      <div
                        key={m.movieName}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-bg/60 px-3.5 py-2.5 text-sm"
                      >
                        <span className="truncate font-medium text-ink">
                          {m.movieName}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted">
                          {m.orders} ·{" "}
                          <strong className="text-ink">
                            {formatRupees(m.revenuePaise)}
                          </strong>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* Top Snacks & Recent Audit Activity */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/[0.07] bg-surface p-5">
                <h2 className="font-display text-lg font-bold tracking-wide text-ink">
                  TOP 5 SNACKS
                </h2>
                <div className="mt-4 space-y-2.5">
                  {summary.topItems.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-bg/50 px-3.5 py-3 text-sm text-muted">
                      <RiRestaurantLine className="size-4 shrink-0 text-muted" aria-hidden="true" />
                      <span>Top snacks will rank here as orders come in.</span>
                    </div>
                  ) : (
                    summary.topItems.map((item, idx) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-bg/60 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold/15 text-xs font-bold text-gold">
                            {idx + 1}
                          </span>
                          <span className="truncate font-medium text-ink">
                            {item.name}
                          </span>
                        </div>
                        <span className="shrink-0 tabular-nums text-muted">
                          {item.quantity} sold ·{" "}
                          <strong className="text-gold">
                            {formatRupees(item.revenuePaise)}
                          </strong>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-white/[0.07] bg-surface p-5">
                <h2 className="font-display text-lg font-bold tracking-wide text-ink">
                  RECENT AUDIT LOG
                </h2>
                <div className="mt-4 space-y-2">
                  {summary.recentAudits.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-bg/50 px-3.5 py-3 text-sm text-muted">
                      <RiHistoryLine className="size-4 shrink-0 text-muted" aria-hidden="true" />
                      <span>Quiet so far — manager &amp; system actions appear here.</span>
                    </div>
                  ) : (
                    summary.recentAudits.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-bg/60 px-3.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-gold">
                            {a.actorRole.toUpperCase()}
                          </span>{" "}
                          <span className="text-ink">
                            {formatAuditLabel(a.action)}
                          </span>{" "}
                          <span className="text-muted">({a.entityType})</span>
                        </div>
                        <time
                          dateTime={a.createdAt}
                          className="shrink-0 tabular-nums text-muted"
                        >
                          {formatAuditTime(a.createdAt)}
                        </time>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

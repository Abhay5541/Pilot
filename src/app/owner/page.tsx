"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  RiAlertLine,
  RiCheckDoubleLine,
  RiCoinsFill,
  RiHistoryLine,
  RiLogoutBoxRLine,
  RiMovie2Line,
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

const subscribeNoop = () => () => {};

function getIstGreeting(): string {
  const istHour = new Date(Date.now() + 5.5 * 60 * 60 * 1000).getUTCHours();
  if (istHour >= 5 && istHour < 12) return "Good morning";
  if (istHour >= 12 && istHour < 17) return "Good afternoon";
  return "Good evening";
}

export default function OwnerDashboardPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const greeting = React.useSyncExternalStore(
    subscribeNoop,
    getIstGreeting,
    () => "Welcome back"
  );
  const [range, setRange] = React.useState<OwnerRange>("today");
  const [summary, setSummary] = React.useState<OwnerSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const inFlightRef = React.useRef(false);
  const lastUpdatedRef = React.useRef<number>(0);

  const loadSummary = React.useCallback(
    async (targetRange: OwnerRange, forceFull = false) => {
      if (forceFull) {
        abortRef.current?.abort();
        lastUpdatedRef.current = 0;
      } else if (inFlightRef.current) {
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;
      let timedOut = false;
      const timeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 25000);

      setError(null);
      let redirecting = false;
      try {
        const sinceQuery =
          !forceFull && lastUpdatedRef.current > 0
            ? `&since=${lastUpdatedRef.current}`
            : "";
        const res = await fetch(
          `/api/owner/summary?range=${encodeURIComponent(targetRange)}${sinceQuery}`,
          { cache: "no-store", signal: controller.signal }
        );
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
        setSummary(data.summary);
        if (typeof data.lastUpdatedMs === "number" && data.lastUpdatedMs > 0) {
          lastUpdatedRef.current = data.lastUpdatedMs;
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          if (timedOut) {
            setError("Summary request timed out. Please retry.");
          }
          return;
        }
        setError("Network issue while loading summary. Please retry.");
      } finally {
        clearTimeout(timeoutId);
        if (abortRef.current === controller) {
          inFlightRef.current = false;
          if (!redirecting) {
            setLoading(false);
          }
        }
      }
    },
    [router]
  );

  React.useEffect(() => {
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout>;

    const runPoll = async (forceFull = false) => {
      await loadSummary(range, forceFull);
      if (!cancelled && !document.hidden) {
        timerId = setTimeout(() => void runPoll(false), 5000);
      }
    };

    void runPoll(true);
    const onVisible = () => {
      if (!document.hidden) {
        clearTimeout(timerId);
        void runPoll(false);
      }
    };
    const onOnline = () => {
      clearTimeout(timerId);
      void runPoll(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      abortRef.current?.abort();
      inFlightRef.current = false;
    };
  }, [range, loadSummary]);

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
          icon: RiCoinsFill,
        },
        {
          label: "Paid orders",
          value: "—",
          delta: "Syncing...",
          deltaColor: "neutral",
          icon: RiCheckDoubleLine,
        },
        {
          label: "Avg. order value",
          value: "—",
          delta: "Syncing...",
          deltaColor: "neutral",
          icon: RiShoppingBasket2Fill,
        },
        {
          label: "Refunds & alerts",
          value: "—",
          delta: "Syncing...",
          deltaColor: "neutral",
          icon: RiTicket2Line,
        },
      ];
    }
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
                {summary?.theatreName ?? "Theatre"} · Owner overview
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
            <h1 className="font-display truncate text-2xl font-bold tracking-tight sm:text-3xl">
              {greeting}
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              {range === "today"
                ? "Today at the theatre"
                : range === "7d"
                  ? "Last 7 days at the theatre"
                  : "Last 30 days at the theatre"}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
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
                  className={`relative min-h-[44px] rounded-full px-4 text-xs font-bold transition-colors cursor-pointer ${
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
            <StatCards variant="plain" columns={4} stats={stats} />
            <div className="grid gap-5 lg:grid-cols-2">
              <Skeleton shape="rect" className="h-72 w-full rounded-2xl" />
              <Skeleton shape="rect" className="h-72 w-full rounded-2xl" />
            </div>
          </div>
        ) : !summary ? (
          error ? null : (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/[0.07] bg-surface p-6 text-center text-sm text-muted">
              <span>Unable to load summary data right now.</span>
              <button
                type="button"
                onClick={() => void loadSummary(range, true)}
                className="min-h-[44px] rounded-full bg-gold px-5 text-xs font-bold text-bg cursor-pointer"
              >
                Retry
              </button>
            </div>
          )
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

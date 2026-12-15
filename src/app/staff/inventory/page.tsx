"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  formatRupees,
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuItem,
} from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import { FoodArt } from "@/components/FoodArt";
import { SearchField } from "@/components/base/search-field/search-field";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { StatusDot } from "@/components/base/badges/status-dot";
import { toast } from "@/components/base/toast/toast";
import { subscribeToTables } from "@/lib/realtime";

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  popcorn: "Popcorn",
  drinks: "Drinks",
  snacks: "Snacks",
  combos: "Combos",
};

export default function StaffInventoryPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [lowStockThreshold, setLowStockThreshold] = React.useState(5);
  const [loading, setLoading] = React.useState(true);
  const [restockIds, setRestockIds] = React.useState<string[]>([]);
  const [pinnedItemId, setPinnedItemId] = React.useState<string | null>(null);
  const settleTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinnedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    pinnedRef.current = pinnedItemId;
  }, [pinnedItemId]);
  const [activeCategory, setActiveCategory] = React.useState<
    "all" | MenuCategory
  >("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const inFlightRef = React.useRef(false);

  const load = React.useCallback(async () => {
    if (pinnedRef.current || inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const [res, settingsRes] = await Promise.all([
        fetch("/api/menu/stock", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (res.status === 401) {
        router.replace("/staff/login");
        return;
      }
      if (settingsRes.ok) {
        const sData = (await settingsRes.json()) as {
          settings?: { lowStockThreshold?: number };
        };
        if (typeof sData.settings?.lowStockThreshold === "number") {
          setLowStockThreshold(sData.settings.lowStockThreshold);
        }
      }
      if (res.ok && !pinnedRef.current) {
        const data = (await res.json()) as { items: MenuItem[] };
        const sorted = [...(data.items ?? [])].sort(
          (a, b) => a.stockQty - b.stockQty
        );
        setItems(sorted);
      }
    } catch {
      // Ignore transient poll/network errors; next interval retries
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [router]);

  React.useEffect(() => {
    void load();
    const unsubscribeRealtime = subscribeToTables(["menu_items"], () => {
      if (!document.hidden) void load();
    });
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    const onOnline = () => void load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      unsubscribeRealtime();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [load]);

  // Re-sync NEEDS RESTOCK automatically whenever not actively mid-tap/typing
  React.useEffect(() => {
    if (pinnedItemId !== null) return;
    setRestockIds(
      [...items]
        .sort((a, b) => a.stockQty - b.stockQty)
        .filter((m) => !m.inStock || m.stockQty <= lowStockThreshold)
        .map((m) => m.id)
    );
  }, [items, pinnedItemId, lowStockThreshold]);

  const updateQty = async (itemId: string, nextQty: number) => {
    const clamped = Math.max(0, nextQty);
    setPinnedItemId(itemId);
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      setPinnedItemId(null);
    }, 1200);

    setItems((curr) =>
      curr.map((m) =>
        m.id === itemId
          ? { ...m, stockQty: clamped, inStock: clamped > 0 }
          : m
      )
    );
    try {
      const res = await fetch("/api/menu/stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          inStock: clamped > 0,
          stockQty: clamped,
        }),
      });
      if (!res.ok) {
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        pinnedRef.current = null;
        setPinnedItemId(null);
        toast.error("Could not update stock");
        void load();
      }
    } catch {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      pinnedRef.current = null;
      setPinnedItemId(null);
      toast.error("Network error while updating stock");
      void load();
    }
  };

  const adjustQty = async (itemId: string, delta: number) => {
    setPinnedItemId(itemId);
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      setPinnedItemId(null);
    }, 1200);

    setItems((curr) =>
      curr.map((m) => {
        if (m.id !== itemId) return m;
        const next = Math.max(0, m.stockQty + delta);
        return { ...m, stockQty: next, inStock: next > 0 };
      })
    );
    try {
      const res = await fetch("/api/menu/stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          inStock: true,
          stockDelta: delta,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { item?: MenuItem };
        if (data.item) {
          setItems((curr) =>
            curr.map((m) => (m.id === itemId ? data.item! : m))
          );
        }
      } else {
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        pinnedRef.current = null;
        setPinnedItemId(null);
        toast.error("Could not update stock");
        void load();
      }
    } catch {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      pinnedRef.current = null;
      setPinnedItemId(null);
      toast.error("Network error while updating stock");
      void load();
    }
  };

  const soldOutCount = items.filter((m) => !m.inStock || m.stockQty === 0).length;
  const lowStockCount = items.filter((m) => m.inStock && m.stockQty > 0 && m.stockQty <= lowStockThreshold).length;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleItems = React.useMemo(() => {
    if (!normalizedQuery) return items;
    return items.filter(
      (m) =>
        m.name.toLowerCase().includes(normalizedQuery) ||
        CATEGORY_LABELS[m.category].toLowerCase().includes(normalizedQuery)
    );
  }, [items, normalizedQuery]);

  const restockSet = React.useMemo(() => new Set(restockIds), [restockIds]);
  const restockItems = React.useMemo(
    () =>
      activeCategory === "all" && !normalizedQuery
        ? visibleItems.filter((m) => restockSet.has(m.id))
        : [],
    [activeCategory, normalizedQuery, visibleItems, restockSet]
  );

  const renderItemCard = (item: MenuItem) => {
    const isSoldOut = !item.inStock || item.stockQty === 0;
    const isLowStock = !isSoldOut && item.stockQty <= lowStockThreshold;
    const stockCap = Math.max(25, lowStockThreshold * 4);
    const stockRatio = isSoldOut
      ? 0
      : Math.max(0.06, Math.min(1, item.stockQty / stockCap));
    return (
      <article
        key={item.id}
        className={[
          "flex flex-col gap-3 rounded-xl border p-3.5 transition-colors",
          isSoldOut
            ? "border-danger/60 bg-danger/5"
            : isLowStock
              ? "border-gold/50 bg-gold/5"
              : "border-white/[0.07] bg-surface",
        ].join(" ")}
      >
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-elevated">
            <FoodArt icon={item.icon} imageUrl={item.imageUrl} className="h-full w-full" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-ink">{item.name}</p>
            <p className="mt-0.5 text-xs text-muted">
              {formatRupees(item.pricePaise)} ·{" "}
              <span
                className={
                  isSoldOut
                    ? "font-semibold text-danger"
                    : isLowStock
                      ? "font-semibold text-gold"
                      : "font-semibold text-ok"
                }
              >
                {isSoldOut
                  ? "Sold out"
                  : isLowStock
                    ? "Low stock"
                    : "In stock"}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={isSoldOut}
            aria-label={`Mark ${item.name} out of stock`}
            onClick={() => void updateQty(item.id, 0)}
            className="min-h-[44px] shrink-0 rounded-lg border border-danger/35 bg-danger/10 px-3 text-xs font-bold text-danger transition-colors hover:bg-danger/20 active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            Out
          </button>
        </div>

        {/* GPU-only visual stock bar */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full overflow-hidden rounded-full bg-bg/80"
        >
          <div
            className={[
              "h-full w-full origin-left transition-transform duration-300 ease-out motion-reduce:duration-0",
              isSoldOut ? "bg-danger" : isLowStock ? "bg-gold" : "bg-ok",
            ].join(" ")}
            style={{ transform: `scaleX(${stockRatio})` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={item.stockQty <= 0}
              aria-label={`Decrease ${item.name} stock`}
              onClick={() => adjustQty(item.id, -1)}
              className="h-11 w-11 shrink-0 rounded-full border border-line bg-bg text-lg font-semibold text-ink transition-transform active:scale-[0.94] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              −
            </button>
            <label className="flex flex-col items-center">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                aria-label={`${item.name} quantity`}
                value={item.stockQty}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^0-9]/g, "");
                  void updateQty(
                    item.id,
                    digits ? Number.parseInt(digits, 10) : 0
                  );
                }}
                className="h-11 w-14 rounded-lg border border-line bg-bg px-1.5 text-center text-base font-bold tabular-nums text-ink outline-none focus:border-gold sm:text-sm"
              />
              <span className="mt-0.5 text-[10px] font-medium text-muted">
                left
              </span>
            </label>
            <button
              type="button"
              aria-label={`Increase ${item.name} stock`}
              onClick={() => adjustQty(item.id, 1)}
              className="h-11 w-11 shrink-0 rounded-full bg-gold text-lg font-bold text-bg transition-transform active:scale-[0.94] cursor-pointer"
            >
              +
            </button>
          </div>

          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1.5">
              {[10, 25].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  aria-label={`Add ${delta} ${item.name}`}
                  onClick={() => adjustQty(item.id, delta)}
                  className="h-11 min-w-[44px] rounded-full border border-line bg-bg px-3 text-xs font-semibold tabular-nums text-ink transition-transform hover:border-gold/60 active:scale-[0.95] cursor-pointer"
                >
                  +{delta}
                </button>
              ))}
            </div>
            <span className="mt-0.5 text-[10px] font-medium text-muted">
              Quick add
            </span>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader
        active="inventory"
        right={
          <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-ok/30 bg-ok/10 px-2.5 text-xs font-semibold text-ok">
            <StatusDot color="green" halo className="animate-pulse" />
            <span>Live</span>
          </span>
        }
      />

      <main className="mx-auto w-full max-w-6xl space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold">
              Inventory ({items.length})
            </h1>
            {soldOutCount > 0 && (
              <span className="rounded-full border border-danger/40 bg-danger/15 px-2.5 py-0.5 text-xs font-bold text-danger">
                {soldOutCount} sold out
              </span>
            )}
            {lowStockCount > 0 && (
              <span className="rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold">
                {lowStockCount} low stock
              </span>
            )}
          </div>

          <div className="w-full sm:w-64">
            <SearchField
              aria-label="Search inventory items"
              placeholder="Search snacks..."
              value={searchQuery}
              onChange={setSearchQuery}
            />
          </div>
        </div>

        <div className="flex justify-center">
          <div
            role="group"
            aria-label="Filter inventory by category"
            className="glass-chrome inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-white/10 p-1.5 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)]"
          >
            {(["all", ...MENU_CATEGORIES] as const).map((cat) => {
              const isActive = activeCategory === cat;
              const label = cat === "all" ? "All" : CATEGORY_LABELS[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={[
                    "relative min-h-[44px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors",
                    isActive ? "text-bg" : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  {isActive && (
                    <motion.span
                      layoutId="inventory-cat-pill"
                      transition={{
                        type: "spring",
                        bounce: 0.12,
                        duration: 0.32,
                      }}
                      className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {restockItems.length > 0 && (
          <section className="space-y-3 pt-1">
            <div className="flex items-center justify-between border-b border-danger/40 pb-1.5">
              <h2 className="font-display text-lg font-bold tracking-wide text-danger">
                NEEDS RESTOCK{" "}
                <span className="ml-1.5 text-sm font-normal text-muted">
                  ({restockItems.length})
                </span>
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {restockItems.map(renderItemCard)}
            </div>
          </section>
        )}

        {loading && items.length === 0 ? (
          <section
            role="status"
            aria-busy="true"
            aria-label="Loading inventory"
            className="space-y-3 pt-1"
          >
            <Skeleton shape="text" className="h-5 w-36" />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={`inv-skel-${idx}`}
                  className="space-y-3 rounded-xl border border-line bg-surface p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <Skeleton shape="rect" className="h-14 w-14 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton shape="text" className="h-4 w-32" />
                      <Skeleton shape="text" className="h-3 w-20" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/[0.07] pt-2.5">
                    <Skeleton shape="rect" className="h-9 w-24 rounded-full" />
                    <Skeleton shape="rect" className="h-9 w-28 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : visibleItems.length === 0 ? (
          <div className="rounded-xl border border-white/[0.07] bg-surface p-5 text-center text-sm text-muted">
            No snacks match &ldquo;{searchQuery.trim()}&rdquo;.
          </div>
        ) : (
          (activeCategory === "all" ? MENU_CATEGORIES : [activeCategory]).map(
            (cat) => {
              const groupItems = visibleItems.filter(
                (item) =>
                  item.category === cat &&
                  (activeCategory !== "all" ||
                    Boolean(normalizedQuery) ||
                    !restockSet.has(item.id))
              );
              if (groupItems.length === 0) return null;
              return (
                <section key={cat} className="space-y-3 pt-1">
                  <div className="flex items-center justify-between border-b border-line/60 pb-1.5">
                    <h2 className="font-display text-lg font-bold tracking-wide text-ink">
                      {CATEGORY_LABELS[cat].toUpperCase()}{" "}
                      <span className="ml-1.5 text-sm font-normal text-muted">
                        ({groupItems.length})
                      </span>
                    </h2>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {groupItems.map(renderItemCard)}
                  </div>
                </section>
              );
            }
          )
        )}
      </main>
    </div>
  );
}

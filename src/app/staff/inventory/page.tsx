"use client";

import * as React from "react";
import * as Select from "@radix-ui/react-select";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiAddLine } from "@remixicon/react";
import {
  formatRupees,
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuItem,
} from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import { FoodArt } from "@/components/FoodArt";

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  popcorn: "Popcorn",
  drinks: "Drinks",
  snacks: "Snacks",
  combos: "Combos",
};

export default function StaffInventoryPage() {
  const prefersReducedMotion = useReducedMotion();
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [restockIds, setRestockIds] = React.useState<string[]>([]);
  const [pinnedItemId, setPinnedItemId] = React.useState<string | null>(null);
  const settleTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinnedRef = React.useRef<string | null>(null);
  pinnedRef.current = pinnedItemId;
  const [activeCategory, setActiveCategory] = React.useState<
    "all" | MenuCategory
  >("all");
  const [showAdd, setShowAdd] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newCategory, setNewCategory] = React.useState<MenuCategory>("combos");
  const [newPrice, setNewPrice] = React.useState("250");
  const [newStock, setNewStock] = React.useState("15");
  const [newDescription, setNewDescription] = React.useState("");

  const load = React.useCallback(async () => {
    if (pinnedRef.current) return;
    const res = await fetch("/api/menu/stock", { cache: "no-store" });
    if (res.ok && !pinnedRef.current) {
      const data = (await res.json()) as { items: MenuItem[] };
      const sorted = [...(data.items ?? [])].sort(
        (a, b) => a.stockQty - b.stockQty
      );
      setItems(sorted);
    }
  }, []);

  React.useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    const onOnline = () => void load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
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
        .filter((m) => !m.inStock || m.stockQty <= 5)
        .map((m) => m.id)
    );
  }, [items, pinnedItemId]);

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
    await fetch("/api/menu/stock", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId,
        inStock: clamped > 0,
        stockQty: clamped,
      }),
    });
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
    }
  };

  const soldOutCount = items.filter((m) => !m.inStock || m.stockQty === 0).length;
  const lowStockCount = items.filter((m) => m.inStock && m.stockQty > 0 && m.stockQty <= 5).length;

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const res = await fetch("/api/menu/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName.trim(),
        category: newCategory,
        pricePaise: Math.round(Number.parseFloat(newPrice || "0") * 100),
        stockQty: Number.parseInt(newStock || "0", 10),
        description: newDescription.trim() || undefined,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { item: MenuItem };
      setItems((curr) => [...curr, data.item]);
      setNewName("");
      setNewDescription("");
      setShowAdd(false);
    }
  };

  const restockSet = React.useMemo(() => new Set(restockIds), [restockIds]);
  const restockItems = React.useMemo(
    () =>
      activeCategory === "all"
        ? items.filter((m) => restockSet.has(m.id))
        : [],
    [activeCategory, items, restockSet]
  );

  const renderItemCard = (item: MenuItem) => {
    const isSoldOut = !item.inStock || item.stockQty === 0;
    const isLowStock = !isSoldOut && item.stockQty <= 5;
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
            <FoodArt icon={item.icon} className="h-full w-full" />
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
      <StaffHeader active="inventory" right="Kitchen inventory" />

      <main className="mx-auto w-full max-w-6xl space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold">
              ITEM QUANTITIES ({items.length})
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
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
            onClick={() => setShowAdd((v) => !v)}
            className={[
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold cursor-pointer transition-colors",
              showAdd
                ? "border border-line bg-surface text-ink"
                : "bg-gold text-bg",
            ].join(" ")}
          >
            <motion.span
              animate={{ rotate: showAdd ? 45 : 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: "spring", bounce: 0, duration: 0.22 }
              }
              className="inline-flex"
            >
              <RiAddLine className="size-4" aria-hidden="true" />
            </motion.span>
            <span>{showAdd ? "Close" : "Add item"}</span>
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {showAdd && (
            <motion.div
              key="staff-add-form"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, y: -6 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { height: "auto", opacity: 1, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, y: -6 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { type: "spring", bounce: 0, duration: 0.28 }
              }
              className="overflow-hidden"
            >
              <form
                onSubmit={handleAddItem}
                className="grid gap-3 rounded-2xl border border-gold/40 bg-surface p-4 text-xs sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_1.4fr_auto] lg:items-end"
              >
            <label className="block font-semibold text-muted">
              Item name
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Interval Special"
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold"
              />
            </label>
            <div className="block font-semibold text-muted">
              <span className="block">Category</span>
              <Select.Root
                value={newCategory}
                onValueChange={(val) => setNewCategory(val as MenuCategory)}
              >
                <Select.Trigger
                  aria-label="Category"
                  className="mt-1 flex h-11 w-full items-center justify-between rounded-lg border border-line bg-bg px-3 text-sm font-semibold text-ink outline-none transition-colors hover:border-gold/60 focus:border-gold cursor-pointer"
                >
                  <Select.Value />
                  <Select.Icon className="text-muted">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      aria-hidden="true"
                    >
                      <path
                        d="m6 9 6 6 6-6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </Select.Icon>
                </Select.Trigger>

                <Select.Portal>
                  <Select.Content position="popper" sideOffset={6} asChild>
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.16, ease: "easeOut" }}
                      className="glass-chrome z-50 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[12px] border border-line p-1.5 shadow-2xl"
                    >
                      <Select.Viewport className="space-y-1">
                        {MENU_CATEGORIES.map((c) => (
                          <Select.Item
                            key={c}
                            value={c}
                            className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-[8px] px-3 text-sm font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
                          >
                            <Select.ItemText>
                              {CATEGORY_LABELS[c]}
                            </Select.ItemText>
                            <Select.ItemIndicator className="text-gold">
                              ✓
                            </Select.ItemIndicator>
                          </Select.Item>
                        ))}
                      </Select.Viewport>
                    </motion.div>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </div>
            <label className="block font-semibold text-muted">
              Price (₹)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                value={newPrice}
                onChange={(e) =>
                  setNewPrice(e.target.value.replace(/[^0-9]/g, ""))
                }
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold"
              />
            </label>
            <label className="block font-semibold text-muted">
              Stock
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                value={newStock}
                onChange={(e) =>
                  setNewStock(e.target.value.replace(/[^0-9]/g, ""))
                }
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold"
              />
            </label>
            <label className="block font-semibold text-muted">
              Deal note (optional)
              <input
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="e.g. Freshly popped + drink"
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm font-normal text-ink outline-none focus:border-gold"
              />
            </label>
            <button
              type="submit"
              className="h-11 rounded-lg bg-gold px-5 text-sm font-bold text-bg transition-transform active:scale-[0.97] cursor-pointer"
            >
              Save
            </button>
          </form>
            </motion.div>
          )}
        </AnimatePresence>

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
                    "relative min-h-[36px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors",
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

        {(activeCategory === "all" ? MENU_CATEGORIES : [activeCategory]).map(
          (cat) => {
            const groupItems = items.filter(
              (item) =>
                item.category === cat &&
                (activeCategory !== "all" || !restockSet.has(item.id))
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
        )}
      </main>
    </div>
  );
}

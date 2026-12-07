"use client";

import * as React from "react";
import { motion } from "motion/react";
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
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [activeCategory, setActiveCategory] = React.useState<
    "all" | MenuCategory
  >("all");

  const load = React.useCallback(async () => {
    const res = await fetch("/api/menu/stock", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { items: MenuItem[] };
      setItems(data.items ?? []);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const updateQty = async (itemId: string, nextQty: number) => {
    const clamped = Math.max(0, nextQty);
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

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader active="inventory" right="Kitchen inventory" />

      <main className="mx-auto w-full max-w-6xl space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-bold">
            ITEM QUANTITIES ({items.length})
          </h1>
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

        {(activeCategory === "all" ? MENU_CATEGORIES : [activeCategory]).map(
          (cat) => {
            const groupItems = items.filter((item) => item.category === cat);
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
                  {groupItems.map((item) => (
                    <article
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-elevated">
                          <FoodArt icon={item.icon} className="h-full w-full" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {formatRupees(item.pricePaise)} ·{" "}
                            <span
                              className={
                                item.inStock
                                  ? "font-semibold text-ok"
                                  : "font-semibold text-danger"
                              }
                            >
                              {item.inStock ? "In stock" : "Sold out"}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-line/60 pt-2.5">
                        <button
                          type="button"
                          aria-label={`Decrease ${item.name} stock`}
                          onClick={() => updateQty(item.id, item.stockQty - 1)}
                          className="h-11 w-11 rounded-full border border-line bg-bg text-xl font-semibold text-ink cursor-pointer"
                        >
                          −
                        </button>
                        <span className="text-base font-bold tabular-nums text-ink">
                          {item.stockQty}{" "}
                          <span className="text-xs font-normal text-muted">
                            left
                          </span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${item.name} stock`}
                          onClick={() => updateQty(item.id, item.stockQty + 1)}
                          className="h-11 w-11 rounded-full bg-gold text-xl font-bold text-bg cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          }
        )}
      </main>
    </div>
  );
}

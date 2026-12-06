"use client";

import * as React from "react";
import {
  formatRupees,
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuItem,
} from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import { FoodArt } from "@/components/FoodArt";

export default function StaffInventoryPage() {
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<MenuCategory>("snacks");
  const [priceRupees, setPriceRupees] = React.useState("150");
  const [stockQty, setStockQty] = React.useState("20");
  const [adding, setAdding] = React.useState(false);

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

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || adding) return;
    setAdding(true);
    try {
      const pricePaise = Math.round(
        Number.parseFloat(priceRupees || "0") * 100
      );
      const qty = Number.parseInt(stockQty || "0", 10);
      const res = await fetch("/api/menu/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category,
          pricePaise,
          stockQty: qty,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { item: MenuItem };
        setItems((curr) => [...curr, data.item]);
        setName("");
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader active="inventory" right="Kitchen inventory" />

      <main className="grid gap-6 p-4 lg:grid-cols-[1fr_340px]">
        <section className="space-y-3">
          <h1 className="font-display text-2xl font-bold">
            ITEM QUANTITIES ({items.length})
          </h1>

          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
              >
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-surface-elevated">
                  <FoodArt icon={item.icon} className="h-12 w-12" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{item.name}</p>
                  <p className="text-xs text-muted">
                    {formatRupees(item.pricePaise)} ·{" "}
                    {item.inStock ? "In stock" : "Sold out"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease ${item.name} stock`}
                    onClick={() => updateQty(item.id, item.stockQty - 1)}
                    className="h-11 w-11 rounded-full border border-line text-xl cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-8 text-center font-bold tabular-nums">
                    {item.stockQty}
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

        <section className="h-fit rounded-xl border border-line bg-surface p-5">
          <h2 className="font-display text-xl font-bold">ADD NEW ITEM</h2>
          <form onSubmit={handleAddItem} className="mt-4 space-y-3 text-sm">
            <label className="block">
              Item name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Peri Peri Fries"
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              />
            </label>

            <label className="block">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MenuCategory)}
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              >
                {MENU_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                Price (₹)
                <input
                  type="number"
                  min={1}
                  required
                  value={priceRupees}
                  onChange={(e) => setPriceRupees(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                />
              </label>
              <label className="block">
                Quantity
                <input
                  type="number"
                  min={0}
                  required
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={adding}
              className="mt-2 min-h-[48px] w-full rounded-lg bg-gold font-bold text-bg cursor-pointer disabled:opacity-50"
            >
              {adding ? "Adding..." : "+ Add to menu"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

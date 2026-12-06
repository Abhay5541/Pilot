"use client";

import * as React from "react";
import {
  formatRupees,
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuItem,
} from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { FoodArt } from "@/components/FoodArt";

export default function AdminMenuPage() {
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [showAdd, setShowAdd] = React.useState(false);
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<MenuCategory>("snacks");
  const [priceRupees, setPriceRupees] = React.useState("180");
  const [stockQty, setStockQty] = React.useState("20");

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editPrice, setEditPrice] = React.useState("");
  const [editQty, setEditQty] = React.useState("");

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/menu/stock", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { items: MenuItem[] };
        setItems(data.items ?? []);
      }
    })();
  }, []);

  const toggleStock = async (itemId: string, inStock: boolean) => {
    setItems((curr) =>
      curr.map((m) => (m.id === itemId ? { ...m, inStock } : m))
    );
    await fetch("/api/menu/stock", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, inStock }),
    });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch("/api/menu/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        category,
        pricePaise: Math.round(Number.parseFloat(priceRupees || "0") * 100),
        stockQty: Number.parseInt(stockQty || "0", 10),
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { item: MenuItem };
      setItems((curr) => [...curr, data.item]);
      setName("");
      setShowAdd(false);
    }
  };

  const startEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.pricePaise / 100));
    setEditQty(String(item.stockQty));
  };

  const saveEdit = async (itemId: string) => {
    const res = await fetch("/api/menu/stock", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId,
        name: editName.trim(),
        pricePaise: Math.round(Number.parseFloat(editPrice || "0") * 100),
        stockQty: Number.parseInt(editQty || "0", 10),
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { item: MenuItem };
      setItems((curr) =>
        curr.map((m) => (m.id === itemId ? data.item : m))
      );
      setEditingId(null);
    }
  };

  return (
    <AdminShell active="menu">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Menu items</h1>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="min-h-[44px] rounded-lg bg-gold px-4 py-2 font-bold text-bg cursor-pointer"
        >
          {showAdd ? "Close" : "+ Add item"}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="mt-4 grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-5"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Item name"
            className="h-11 rounded-lg border border-line bg-bg px-3 text-sm text-ink sm:col-span-2"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MenuCategory)}
            className="h-11 rounded-lg border border-line bg-bg px-3 text-sm text-ink"
          >
            {MENU_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={priceRupees}
            onChange={(e) => setPriceRupees(e.target.value)}
            placeholder="Price ₹"
            className="h-11 rounded-lg border border-line bg-bg px-3 text-sm text-ink"
          />
          <button
            type="submit"
            className="h-11 rounded-lg bg-gold font-bold text-bg cursor-pointer"
          >
            Save item
          </button>
        </form>
      )}

      <div className="mt-5 overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th className="p-4">Item</th>
              <th className="p-4">Category</th>
              <th className="p-4">Price</th>
              <th className="p-4">Stock</th>
              <th className="p-4">Available</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <tr key={item.id} className="border-t border-line/70">
                  <td className="flex items-center gap-3 p-4 font-medium">
                    <div className="food-stage grid h-11 w-11 shrink-0 place-items-center rounded-lg">
                      <FoodArt icon={item.icon} className="h-9 w-9" />
                    </div>
                    {isEditing ? (
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        aria-label="Edit item name"
                        className="h-9 rounded border border-line bg-bg px-2 text-sm text-ink"
                      />
                    ) : (
                      <span>{item.name}</span>
                    )}
                  </td>
                  <td className="p-4 capitalize text-muted">{item.category}</td>
                  <td className="p-4 font-semibold">
                    {isEditing ? (
                      <input
                        type="number"
                        min={1}
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        aria-label="Edit item price"
                        className="h-9 w-20 rounded border border-line bg-bg px-2 text-sm text-ink"
                      />
                    ) : (
                      formatRupees(item.pricePaise)
                    )}
                  </td>
                  <td className="p-4 text-muted">
                    {isEditing ? (
                      <input
                        type="number"
                        min={0}
                        value={editQty}
                        onChange={(e) => setEditQty(e.target.value)}
                        aria-label="Edit stock quantity"
                        className="h-9 w-20 rounded border border-line bg-bg px-2 text-sm text-ink"
                      />
                    ) : (
                      `${item.stockQty} left`
                    )}
                  </td>
                  <td className="p-4">
                    <input
                      type="checkbox"
                      aria-label={`Toggle ${item.name} availability`}
                      checked={item.inStock}
                      onChange={(e) => toggleStock(item.id, e.target.checked)}
                      className="h-5 w-5 accent-gold"
                    />
                  </td>
                  <td className="p-4">
                    {isEditing ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => saveEdit(item.id)}
                          className="min-h-[36px] rounded bg-gold px-3 py-1 text-xs font-bold text-bg cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[36px] rounded border border-line px-2.5 py-1 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="min-h-[36px] rounded border border-line px-3 py-1 text-xs font-semibold cursor-pointer"
                      >
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

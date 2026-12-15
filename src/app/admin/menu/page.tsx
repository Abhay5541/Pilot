"use client";

import * as React from "react";
import * as Select from "@radix-ui/react-select";
import { RiAddLine } from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  formatRupees,
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuItem,
  type MenuItemIcon,
} from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { ProductImagePicker } from "@/components/admin/ProductImagePicker";
import { FoodArt } from "@/components/FoodArt";
import { Switch } from "@/components/base/switch/switch";
import { Chip } from "@/components/base/badges/chip";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { toast } from "@/components/base/toast/toast";
import { subscribeToTables } from "@/lib/realtime";

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  popcorn: "Popcorn",
  drinks: "Drinks",
  snacks: "Snacks",
  combos: "Combos",
};

const CATEGORY_DEFAULT_ICON: Record<MenuCategory, MenuItemIcon> = {
  popcorn: "popcorn",
  drinks: "cola",
  snacks: "samosa",
  combos: "combo",
};

export default function AdminMenuPage() {
  const prefersReducedMotion = useReducedMotion();
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [lowStockThreshold, setLowStockThreshold] = React.useState(5);
  const [loading, setLoading] = React.useState(true);
  const [activeCategory, setActiveCategory] = React.useState<
    "all" | MenuCategory
  >("all");
  const [showAdd, setShowAdd] = React.useState(false);
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<MenuCategory>("snacks");
  const [priceRupees, setPriceRupees] = React.useState("180");
  const [stockQty, setStockQty] = React.useState("20");
  const [description, setDescription] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [savingsRupees, setSavingsRupees] = React.useState("");
  const [isFeatured, setIsFeatured] = React.useState(false);
  const [isVeg, setIsVeg] = React.useState(true);
  const [newIcon, setNewIcon] = React.useState<MenuItemIcon>("samosa");
  const [newImageUrl, setNewImageUrl] = React.useState<string | null>(null);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editPrice, setEditPrice] = React.useState("");
  const [editQty, setEditQty] = React.useState("");
  const [editIsVeg, setEditIsVeg] = React.useState(true);
  const [editIcon, setEditIcon] = React.useState<MenuItemIcon>("popcorn");
  const [editImageUrl, setEditImageUrl] = React.useState<string | null>(null);
  const [editDescription, setEditDescription] = React.useState("");
  const [editSavingsRupees, setEditSavingsRupees] = React.useState("");

  const loadMenu = React.useCallback(async () => {
    try {
      const [stockRes, settingsRes] = await Promise.all([
        fetch("/api/menu/stock", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (stockRes.ok) {
        const data = (await stockRes.json()) as { items: MenuItem[] };
        setItems(data.items ?? []);
      }
      if (settingsRes.ok) {
        const data = (await settingsRes.json()) as {
          settings?: { lowStockThreshold?: number };
        };
        if (typeof data.settings?.lowStockThreshold === "number") {
          setLowStockThreshold(data.settings.lowStockThreshold);
        }
      }
    } catch {
      toast.error("Could not load menu items");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadMenu();
    const unsubscribeRealtime = subscribeToTables(["menu_items"], () => {
      if (!document.hidden) void loadMenu();
    });
    return () => unsubscribeRealtime();
  }, [loadMenu]);

  const toggleStock = async (itemId: string, inStock: boolean) => {
    setItems((curr) =>
      curr.map((m) => (m.id === itemId ? { ...m, inStock } : m))
    );
    try {
      const res = await fetch("/api/menu/stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, inStock }),
      });
      if (!res.ok) {
        setItems((curr) =>
          curr.map((m) => (m.id === itemId ? { ...m, inStock: !inStock } : m))
        );
        toast.error("Could not update stock");
      }
    } catch {
      setItems((curr) =>
        curr.map((m) => (m.id === itemId ? { ...m, inStock: !inStock } : m))
      );
      toast.error("Network error while updating stock");
    }
  };

  const toggleFeatured = async (itemId: string, nextFeatured: boolean) => {
    setItems((curr) =>
      curr.map((m) =>
        m.id === itemId ? { ...m, isFeatured: nextFeatured } : m
      )
    );
    try {
      const res = await fetch("/api/menu/stock", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, isFeatured: nextFeatured }),
      });
      if (!res.ok) {
        setItems((curr) =>
          curr.map((m) =>
            m.id === itemId ? { ...m, isFeatured: !nextFeatured } : m
          )
        );
        toast.error("Could not update featured item");
      }
    } catch {
      setItems((curr) =>
        curr.map((m) =>
          m.id === itemId ? { ...m, isFeatured: !nextFeatured } : m
        )
      );
      toast.error("Network error while updating featured item");
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      const savingsVal = Number.parseFloat(savingsRupees || "0");
      const res = await fetch("/api/menu/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category,
          pricePaise: Math.round(Number.parseFloat(priceRupees || "0") * 100),
          stockQty: Number.parseInt(stockQty || "0", 10),
          description: description.trim() || undefined,
          isFeatured: isFeatured || category === "combos",
          isVeg,
          icon: newIcon,
          imageUrl: newImageUrl,
          savingsPaise:
            Number.isFinite(savingsVal) && savingsVal > 0
              ? Math.round(savingsVal * 100)
              : undefined,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { item: MenuItem };
        setItems((curr) => [...curr, data.item]);
        setName("");
        setDescription("");
        setSavingsRupees("");
        setIsFeatured(false);
        setIsVeg(true);
        setNewIcon(CATEGORY_DEFAULT_ICON[category]);
        setNewImageUrl(null);
        setShowAdd(false);
        toast.success("Menu item added");
      } else {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(errData.error ?? "Could not add menu item");
      }
    } catch {
      toast.error("Network error while adding item");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(String(Math.round(item.pricePaise / 100)));
    setEditQty(String(item.stockQty));
    setEditIsVeg(item.isVeg !== false);
    setEditIcon(item.icon);
    setEditImageUrl(item.imageUrl ?? null);
    setEditDescription(item.description ?? "");
    setEditSavingsRupees(
      item.savingsPaise && item.savingsPaise > 0
        ? String(Math.round(item.savingsPaise / 100))
        : ""
    );
  };

  const saveEdit = async (itemId: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const editSavingsVal = Number.parseFloat(editSavingsRupees || "0");
      const res = await fetch("/api/menu/stock", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          name: editName.trim(),
          pricePaise: Math.round(Number.parseFloat(editPrice || "0") * 100),
          stockQty: Number.parseInt(editQty || "0", 10),
          description: editDescription.trim(),
          savingsPaise:
            Number.isFinite(editSavingsVal) && editSavingsVal > 0
              ? Math.round(editSavingsVal * 100)
              : 0,
          isVeg: editIsVeg,
          icon: editIcon,
          imageUrl: editImageUrl ?? null,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { item: MenuItem };
        setItems((curr) =>
          curr.map((m) => (m.id === itemId ? data.item : m))
        );
        setEditingId(null);
        toast.success("Menu item updated");
      } else {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(errData.error ?? "Could not update menu item");
      }
    } catch {
      toast.error("Network error while updating item");
    } finally {
      setSubmitting(false);
    }
  };

  const soldOutCount = items.filter((m) => !m.inStock || m.stockQty === 0).length;
  const lowStockCount = items.filter(
    (m) => m.inStock && m.stockQty > 0 && m.stockQty <= lowStockThreshold
  ).length;
  const attentionItems = React.useMemo(
    () =>
      activeCategory === "all"
        ? [...items]
            .filter((m) => !m.inStock || m.stockQty <= lowStockThreshold)
            .sort((a, b) => a.stockQty - b.stockQty)
        : [],
    [activeCategory, items, lowStockThreshold]
  );
  const attentionSet = React.useMemo(
    () => new Set(attentionItems.map((m) => m.id)),
    [attentionItems]
  );

  const renderMenuCard = (item: MenuItem) => {
    const isEditing = editingId === item.id;
    const isSoldOut = !item.inStock || item.stockQty === 0;
    const isLowStock = !isSoldOut && item.stockQty <= lowStockThreshold;
    return (
      <article
        key={item.id}
        className={[
          "flex flex-col gap-3 rounded-xl border p-3.5 transition-colors",
          isEditing
            ? "border-gold/60 bg-surface-elevated shadow-[0_14px_30px_-14px_rgba(0,0,0,0.75)]"
            : isSoldOut
              ? "border-danger/60 bg-danger/5"
              : isLowStock
                ? "border-gold/50 bg-gold/5"
                : "border-white/[0.07] bg-surface",
        ].join(" ")}
      >
        <div className="flex items-center gap-3">
          <div className="food-stage grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg">
            <FoodArt icon={item.icon} imageUrl={item.imageUrl} className="h-full w-full" />
          </div>

          <div className="min-w-0 flex-1">
            {isEditing ? (
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                aria-label="Edit item name"
                className="h-10 w-full rounded-lg border border-line bg-bg px-2.5 text-base font-semibold text-ink outline-none focus:border-gold sm:text-sm"
              />
            ) : (
              <>
                <p className="truncate font-semibold text-ink">{item.name}</p>
                <p className="mt-0.5 text-xs font-medium text-muted tabular-nums">
                  {formatRupees(item.pricePaise)}
                </p>
              </>
            )}
          </div>

          <div className="shrink-0">
            <Switch
              size="sm"
              isSelected={item.inStock}
              onChange={(val) => toggleStock(item.id, val)}
              aria-label={`Toggle ${item.name} availability`}
            />
          </div>
        </div>

        <AnimatePresence initial={false} mode="wait">
          {isEditing ? (
            <motion.div
              key="edit-panel"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { height: "auto", opacity: 1 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : {
                      type: "spring",
                      bounce: 0,
                      duration: 0.28,
                    }
              }
              className="overflow-hidden"
            >
              <div className="space-y-2.5 border-t border-white/[0.07] pt-2.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="block text-muted">
                    Price (₹)
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={editPrice}
                      onChange={(e) =>
                        setEditPrice(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      aria-label="Edit item price"
                      className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2.5 text-sm text-ink outline-none focus:border-gold"
                    />
                  </label>
                  <label className="block text-muted">
                    Stock
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={editQty}
                      onChange={(e) =>
                        setEditQty(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      aria-label="Edit stock quantity"
                      className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2.5 text-sm text-ink outline-none focus:border-gold"
                    />
                  </label>
                </div>
                <label className="block text-xs text-muted">
                  Discount / Save (₹, optional)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={editSavingsRupees}
                    onChange={(e) =>
                      setEditSavingsRupees(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    placeholder="0 (shows Save ₹... badge)"
                    aria-label="Edit discount savings in rupees"
                    className="mt-1 h-9 w-full rounded-lg border border-line bg-bg px-2.5 text-sm text-ink outline-none focus:border-gold"
                  />
                </label>
                <label className="block text-xs text-muted">
                  Description / deal note
                  <textarea
                    rows={2}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Shown when customer taps the item"
                    aria-label="Edit item description"
                    className="mt-1 w-full resize-none rounded-lg border border-line bg-bg px-2.5 py-2 text-sm text-ink outline-none focus:border-gold"
                  />
                </label>
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span>Dietary type</span>
                  <div className="inline-flex items-center gap-2">
                    <Switch
                      size="sm"
                      isSelected={editIsVeg}
                      onChange={setEditIsVeg}
                      aria-label="Vegetarian item"
                    />
                    <span className="font-semibold text-ink">
                      {editIsVeg ? "Veg" : "Non-veg"}
                    </span>
                  </div>
                </div>
                <ProductImagePicker
                  compact
                  instanceId={`edit-${item.id}`}
                  icon={editIcon}
                  imageUrl={editImageUrl}
                  onChangeIcon={setEditIcon}
                  onChangeImageUrl={setEditImageUrl}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => saveEdit(item.id)}
                    className="min-h-[44px] flex-1 rounded-lg bg-gold text-xs font-bold text-bg transition-transform active:scale-[0.97] cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="min-h-[44px] rounded-lg border border-line px-3 text-xs font-semibold text-ink transition-transform active:scale-[0.97] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="view-footer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5 text-xs"
            >
              <Chip
                variant="subtle"
                color={isSoldOut ? "rose" : isLowStock ? "yellow" : "lime"}
                className="font-bold tabular-nums"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
                <span>
                  {isSoldOut
                    ? `No stock · ${item.stockQty} left`
                    : isLowStock
                      ? `Low stock · ${item.stockQty} left`
                      : `Available · ${item.stockQty} left`}
                </span>
              </Chip>
              <div className="flex items-center gap-3">
                <label
                  title="Promote in customer menu top spotlight banner"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted cursor-pointer"
                >
                  <Switch
                    size="sm"
                    isSelected={Boolean(item.isFeatured || item.isCombo)}
                    onChange={(val) => toggleFeatured(item.id, val)}
                    aria-label={`Show ${item.name} in customer top banner`}
                  />
                  <span>Top banner</span>
                </label>
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="min-h-[44px] rounded-lg border border-line px-3.5 text-xs font-semibold text-ink transition-transform hover:border-gold active:scale-[0.97] cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </article>
    );
  };

  return (
    <AdminShell active="menu">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl font-bold">
              Menu items ({loading && items.length === 0 ? "…" : items.length})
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
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold cursor-pointer transition-colors",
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
              key="admin-add-form"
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
                onSubmit={handleAdd}
                className="grid gap-3 rounded-2xl border border-gold/40 bg-surface p-4 text-sm sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-end"
              >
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

            <div>
              <span className="block">Category</span>
              <Select.Root
                value={category}
                onValueChange={(val) => setCategory(val as MenuCategory)}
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
                            className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-[8px] px-3 text-sm font-semibold capitalize text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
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

            <label className="block">
              Price (₹)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                value={priceRupees}
                onChange={(e) =>
                  setPriceRupees(e.target.value.replace(/[^0-9]/g, ""))
                }
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              />
            </label>

            <label className="block">
              Initial stock
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                value={stockQty}
                onChange={(e) =>
                  setStockQty(e.target.value.replace(/[^0-9]/g, ""))
                }
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              />
            </label>

            <label className="block lg:col-span-2">
              Description / deal note
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Hot salted popcorn + chilled cola (shown when tapped)"
                className="mt-1 w-full resize-none rounded-lg border border-line bg-bg px-3 py-2 text-ink outline-none focus:border-gold"
              />
            </label>

            <label className="block">
              Discount / Save amount (₹)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={savingsRupees}
                onChange={(e) =>
                  setSavingsRupees(e.target.value.replace(/[^0-9]/g, ""))
                }
                placeholder="e.g. 50 (shows Save ₹50)"
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              />
            </label>

            <div className="flex h-11 items-center gap-2.5 rounded-lg border border-line bg-bg px-3">
              <Switch
                size="sm"
                isSelected={isVeg}
                onChange={setIsVeg}
                aria-label="Vegetarian item"
              />
              <span className="text-xs font-semibold text-ink">
                {isVeg ? "Veg" : "Non-veg"}
              </span>
            </div>

            <div className="flex h-11 items-center gap-2.5 rounded-lg border border-line bg-bg px-3">
              <Switch
                size="sm"
                isSelected={isFeatured || category === "combos"}
                onChange={setIsFeatured}
                aria-label="Featured special in top moving banner"
              />
              <span className="text-xs font-semibold text-ink">
                Featured special (top banner)
              </span>
            </div>

            <div className="sm:col-span-2 lg:col-span-full">
              <ProductImagePicker
                instanceId="add-item"
                icon={newIcon}
                imageUrl={newImageUrl}
                onChangeIcon={setNewIcon}
                onChangeImageUrl={setNewImageUrl}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-lg bg-gold px-5 font-bold text-bg transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Saving..." : "Save item"}
            </button>
          </form>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex justify-start">
          <div
            role="group"
            aria-label="Filter menu by category"
            className="glass-chrome inline-flex flex-wrap items-center gap-1 rounded-full border border-white/10 p-1.5 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)]"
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
                      layoutId="admin-menu-cat-pill"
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

        {attentionItems.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-danger/40 pb-1.5">
              <h2 className="font-display text-lg font-bold tracking-wide text-danger">
                NEEDS ATTENTION{" "}
                <span className="ml-1.5 text-sm font-normal text-muted">
                  ({attentionItems.length})
                </span>
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {attentionItems.map(renderMenuCard)}
            </div>
          </section>
        )}

        {loading && items.length === 0 ? (
          <section
            role="status"
            aria-busy="true"
            aria-label="Loading menu items"
            className="space-y-3"
          >
            <Skeleton shape="text" className="h-5 w-32" />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={`menu-skel-${idx}`}
                  className="space-y-3 rounded-2xl border border-line bg-surface p-4"
                >
                  <div className="flex items-start gap-3">
                    <Skeleton shape="rect" className="h-16 w-16 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton shape="text" className="h-4 w-32" />
                      <Skeleton shape="text" className="h-3.5 w-20" />
                      <Skeleton shape="text" className="h-3 w-24" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/[0.07] pt-2.5">
                    <Skeleton shape="text" className="h-4 w-16" />
                    <div className="flex items-center gap-2">
                      <Skeleton shape="rect" className="h-6 w-20 rounded-full" />
                      <Skeleton shape="rect" className="h-9 w-14 rounded-lg" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="pt-1 text-center text-xs text-muted">
              Loading menu items…
            </p>
          </section>
        ) : (
          (activeCategory === "all" ? MENU_CATEGORIES : [activeCategory]).map(
            (cat) => {
              const groupItems = items.filter(
                (item) =>
                  item.category === cat &&
                  (activeCategory !== "all" || !attentionSet.has(item.id))
              );
              if (groupItems.length === 0) return null;
              return (
                <section key={cat} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-line/60 pb-1.5">
                    <h2 className="font-display text-lg font-bold tracking-wide text-ink">
                      {CATEGORY_LABELS[cat].toUpperCase()}{" "}
                      <span className="ml-1.5 text-sm font-normal text-muted">
                        ({groupItems.length})
                      </span>
                    </h2>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {groupItems.map(renderMenuCard)}
                  </div>
                </section>
              );
            }
          )
        )}
      </div>
    </AdminShell>
  );
}

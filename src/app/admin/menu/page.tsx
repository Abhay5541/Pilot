"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import {
  RiAddLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiEditLine,
  RiPriceTag3Line,
} from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  DEFAULT_MENU_CATEGORIES,
  formatCategoryLabel,
  formatRupees,
  slugifyCategory,
  type MenuCategory,
  type MenuCategoryDef,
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

const CATEGORY_DEFAULT_ICON: Record<string, MenuItemIcon> = {
  popcorn: "popcorn",
  drinks: "cola",
  snacks: "samosa",
  combos: "combo",
};

export default function AdminMenuPage() {
  const prefersReducedMotion = useReducedMotion();
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [categories, setCategories] = React.useState<MenuCategoryDef[]>(
    DEFAULT_MENU_CATEGORIES
  );
  const [lowStockThreshold, setLowStockThreshold] = React.useState(5);
  const [loading, setLoading] = React.useState(true);
  const [activeCategory, setActiveCategory] = React.useState<
    "all" | MenuCategory
  >("all");
  const [showAdd, setShowAdd] = React.useState(false);
  const [showCategories, setShowCategories] = React.useState(false);
  const [newCategoryLabel, setNewCategoryLabel] = React.useState("");
  const [savingCategories, setSavingCategories] = React.useState(false);
  const [renamingCatId, setRenamingCatId] = React.useState<string | null>(null);
  const [renameCatLabel, setRenameCatLabel] = React.useState("");
  const [archiveTarget, setArchiveTarget] = React.useState<MenuItem | null>(
    null
  );
  const [archiving, setArchiving] = React.useState(false);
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
  const [editCategory, setEditCategory] = React.useState<MenuCategory>("snacks");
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
          settings?: {
            lowStockThreshold?: number;
            menuCategories?: MenuCategoryDef[];
          };
        };
        if (typeof data.settings?.lowStockThreshold === "number") {
          setLowStockThreshold(data.settings.lowStockThreshold);
        }
        if (
          Array.isArray(data.settings?.menuCategories) &&
          data.settings.menuCategories.length > 0
        ) {
          setCategories(data.settings.menuCategories);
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
        setNewIcon(CATEGORY_DEFAULT_ICON[category] ?? "nachos");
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
    setEditCategory(item.category);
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
          category: editCategory,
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

  const saveCategories = async (next: MenuCategoryDef[]) => {
    setSavingCategories(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuCategories: next }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Could not update categories");
        return false;
      }
      const data = (await res.json()) as {
        settings?: { menuCategories?: MenuCategoryDef[] };
      };
      if (data.settings?.menuCategories) {
        setCategories(data.settings.menuCategories);
      } else {
        setCategories(next);
      }
      return true;
    } catch {
      toast.error("Network error updating categories");
      return false;
    } finally {
      setSavingCategories(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newCategoryLabel.trim();
    const id = slugifyCategory(label);
    if (!label || !id) {
      toast.error("Enter a valid category name");
      return;
    }
    if (categories.some((c) => c.id === id)) {
      toast.error("That category already exists");
      return;
    }
    const ok = await saveCategories([...categories, { id, label }]);
    if (ok) {
      setNewCategoryLabel("");
      setCategory(id);
      toast.success(`Added category "${label}"`);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (categories.length <= 1) {
      toast.error("At least one category is required");
      return;
    }
    if (items.some((m) => m.category === id)) {
      toast.error("Move or delete items in this category first");
      return;
    }
    const next = categories.filter((c) => c.id !== id);
    const ok = await saveCategories(next);
    if (ok) {
      if (activeCategory === id) setActiveCategory("all");
      if (category === id && next[0]) setCategory(next[0].id);
      toast.success("Category removed");
    }
  };

  const handleRenameCategory = async (id: string) => {
    const label = renameCatLabel.trim();
    if (!label) {
      toast.error("Category name cannot be empty");
      return;
    }
    const duplicate = categories.some(
      (c) => c.id !== id && c.label.toLowerCase() === label.toLowerCase()
    );
    if (duplicate) {
      toast.error("Another category already uses that name");
      return;
    }
    const next = categories.map((c) => (c.id === id ? { ...c, label } : c));
    const ok = await saveCategories(next);
    if (ok) {
      setRenamingCatId(null);
      setRenameCatLabel("");
      toast.success(`Renamed category to "${label}"`);
    }
  };

  const handleArchiveItem = async () => {
    if (!archiveTarget || archiving) return;
    setArchiving(true);
    try {
      const res = await fetch(
        `/api/menu/stock?itemId=${encodeURIComponent(archiveTarget.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setItems((curr) => curr.filter((m) => m.id !== archiveTarget.id));
        if (editingId === archiveTarget.id) setEditingId(null);
        toast.success(`Removed "${archiveTarget.name}" from menu`);
        setArchiveTarget(null);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Could not remove item");
      }
    } catch {
      toast.error("Network error while removing item");
    } finally {
      setArchiving(false);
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
          editingId === item.id
            ? "border-gold/60 bg-surface-elevated"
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
            <p className="truncate font-semibold text-ink">{item.name}</p>
            <p className="mt-0.5 text-xs font-medium text-muted tabular-nums">
              {formatRupees(item.pricePaise)}
            </p>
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5 text-xs">
          <Chip
            variant="subtle"
            color={isSoldOut ? "rose" : isLowStock ? "yellow" : "lime"}
            className="font-bold tabular-nums"
          >
            {isSoldOut
              ? `No stock · ${item.stockQty} left`
              : isLowStock
                ? `Low stock · ${item.stockQty} left`
                : `Available · ${item.stockQty} left`}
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
        </div>
      </article>
    );
  };

  const editingItem = editingId
    ? items.find((m) => m.id === editingId) ?? null
    : null;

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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCategories((v) => !v)}
              className={[
                "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold cursor-pointer transition-colors",
                showCategories
                  ? "border-gold/50 bg-gold/10 text-gold"
                  : "border-line bg-surface text-ink hover:border-white/25",
              ].join(" ")}
            >
              <RiPriceTag3Line className="size-4" aria-hidden="true" />
              <span>Categories</span>
            </button>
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
        </div>

        <AnimatePresence initial={false}>
          {showCategories && (
            <motion.div
              key="admin-categories-panel"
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
              <div className="space-y-3 rounded-2xl border border-white/10 bg-surface p-4 text-sm">
                <form
                  onSubmit={handleAddCategory}
                  className="flex flex-wrap items-end gap-2.5"
                >
                  <label className="min-w-[200px] flex-1 block text-xs font-semibold text-muted">
                    New category name
                    <input
                      value={newCategoryLabel}
                      onChange={(e) => setNewCategoryLabel(e.target.value)}
                      placeholder="e.g. Desserts or Ice Cream"
                      maxLength={40}
                      className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-gold"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={savingCategories || !newCategoryLabel.trim()}
                    className="min-h-[44px] rounded-full bg-gold px-5 text-xs font-bold text-bg disabled:opacity-50 cursor-pointer"
                  >
                    {savingCategories ? "Saving..." : "+ Add category"}
                  </button>
                </form>

                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const count = items.filter((m) => m.category === cat.id).length;
                    const isRenaming = renamingCatId === cat.id;
                    return isRenaming ? (
                      <div
                        key={cat.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-bg px-2.5 py-1"
                      >
                        <input
                          value={renameCatLabel}
                          onChange={(e) => setRenameCatLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleRenameCategory(cat.id);
                            } else if (e.key === "Escape") {
                              setRenamingCatId(null);
                            }
                          }}
                          aria-label={`Rename ${cat.label}`}
                          maxLength={40}
                          autoFocus
                          className="h-7 w-28 bg-transparent text-xs font-semibold text-ink outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingCategories}
                          onClick={() => void handleRenameCategory(cat.id)}
                          className="rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold text-bg cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingCatId(null)}
                          aria-label="Cancel rename"
                          className="grid h-6 w-6 place-items-center rounded-full text-muted hover:text-ink cursor-pointer"
                        >
                          <RiCloseLine className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <span
                        key={cat.id}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-line bg-bg/60 py-1 pl-3.5 pr-1 text-xs font-semibold text-ink"
                      >
                        <span>{cat.label}</span>
                        <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] text-muted tabular-nums">
                          {count}
                        </span>
                        <button
                          type="button"
                          disabled={savingCategories}
                          onClick={() => {
                            setRenamingCatId(cat.id);
                            setRenameCatLabel(cat.label);
                          }}
                          aria-label={`Rename ${cat.label} category`}
                          className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-gold/15 hover:text-gold cursor-pointer"
                        >
                          <RiEditLine className="size-3.5" aria-hidden="true" />
                        </button>
                        {count === 0 && categories.length > 1 && (
                          <button
                            type="button"
                            disabled={savingCategories}
                            onClick={() => void handleDeleteCategory(cat.id)}
                            aria-label={`Remove ${cat.label} category`}
                            className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-danger/15 hover:text-danger cursor-pointer"
                          >
                            <RiCloseLine className="size-4" aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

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
                className="grid grid-cols-1 gap-3.5 rounded-2xl border border-gold/40 bg-surface p-4 text-sm sm:grid-cols-2 lg:grid-cols-12"
              >
            <label className="block text-xs font-semibold text-muted lg:col-span-5">
              Item name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Peri Peri Fries"
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
              />
            </label>

            <div className="lg:col-span-3">
              <span className="block text-xs font-semibold text-muted">
                Category
              </span>
              <Select.Root
                value={category}
                onValueChange={(val) => setCategory(val as MenuCategory)}
              >
                <Select.Trigger
                  aria-label="Category"
                  className="mt-1.5 flex h-11 w-full items-center justify-between rounded-lg border border-line bg-bg px-3 text-sm font-semibold text-ink outline-none transition-colors hover:border-gold/60 focus:border-gold cursor-pointer"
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
                        {categories.map((c) => (
                          <Select.Item
                            key={c.id}
                            value={c.id}
                            className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-[8px] px-3 text-sm font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
                          >
                            <Select.ItemText>{c.label}</Select.ItemText>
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

            <label className="block text-xs font-semibold text-muted lg:col-span-2">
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
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-muted lg:col-span-2">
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
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-muted sm:col-span-2 lg:col-span-5">
              Description / deal note
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Hot salted popcorn + chilled cola"
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-muted lg:col-span-3">
              Discount (₹)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={savingsRupees}
                onChange={(e) =>
                  setSavingsRupees(e.target.value.replace(/[^0-9]/g, ""))
                }
                placeholder="e.g. 50 (Save ₹50)"
                className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
              />
            </label>

            <div className="sm:col-span-2 lg:col-span-4">
              <span className="block text-xs font-semibold text-muted">
                Options
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                <div className="flex h-11 items-center gap-2 rounded-lg border border-line bg-bg px-3">
                  <Switch
                    size="sm"
                    isSelected={isVeg}
                    onChange={setIsVeg}
                    aria-label="Vegetarian item"
                  />
                  <span className="truncate text-xs font-semibold text-ink">
                    {isVeg ? "Veg" : "Non-veg"}
                  </span>
                </div>

                <div className="flex h-11 items-center gap-2 rounded-lg border border-line bg-bg px-3">
                  <Switch
                    size="sm"
                    isSelected={isFeatured || category === "combos"}
                    onChange={setIsFeatured}
                    aria-label="Featured special in top moving banner"
                  />
                  <span className="truncate text-xs font-semibold text-ink">
                    Top banner
                  </span>
                </div>
              </div>
            </div>

            <div className="col-span-full">
              <ProductImagePicker
                instanceId="add-item"
                itemName={name}
                icon={newIcon}
                imageUrl={newImageUrl}
                onChangeIcon={setNewIcon}
                onChangeImageUrl={setNewImageUrl}
              />
            </div>

            <div className="col-span-full flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] w-full rounded-full bg-gold px-6 text-sm font-bold text-bg transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50 sm:w-auto"
              >
                {submitting ? "Saving..." : "Save item"}
              </button>
            </div>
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
            {[{ id: "all", label: "All" }, ...categories].map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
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
                  <span className="relative z-10">{cat.label}</span>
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
          (activeCategory === "all"
            ? categories.map((c) => c.id)
            : [activeCategory]
          ).map((cat) => {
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
                      {formatCategoryLabel(cat, categories).toUpperCase()}{" "}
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

      <Dialog.Root
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open && !archiving) setArchiveTarget(null);
        }}
      >
        <AnimatePresence>
          {archiveTarget && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 pointer-events-none">
                <Dialog.Content asChild>
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    transition={{ type: "spring", bounce: 0, duration: 0.24 }}
                    className="glass-chrome pointer-events-auto w-full max-w-md rounded-t-[24px] rounded-b-none border border-white/15 p-5 shadow-2xl outline-none sm:rounded-[22px]"
                  >
                    <Dialog.Title className="font-display text-xl font-bold text-ink">
                      Remove &ldquo;{archiveTarget.name}&rdquo;?
                    </Dialog.Title>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      This hides the item from Customer Menu and Staff Inventory.
                      Past orders, e-bills, and reports stay intact.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          disabled={archiving}
                          className="min-h-[44px] rounded-full border border-line px-4 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                      </Dialog.Close>
                      <button
                        type="button"
                        disabled={archiving}
                        onClick={() => void handleArchiveItem()}
                        className="min-h-[44px] rounded-full bg-danger px-5 text-xs font-bold text-ink transition-transform active:scale-[0.97] disabled:opacity-60 cursor-pointer"
                      >
                        {archiving ? "Removing..." : "Remove item"}
                      </button>
                    </div>
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      <Dialog.Root
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open && !submitting) setEditingId(null);
        }}
      >
        <AnimatePresence>
          {editingItem && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 pointer-events-none">
                <Dialog.Content asChild>
                  <motion.form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEdit(editingItem.id);
                    }}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    transition={{ type: "spring", bounce: 0, duration: 0.26 }}
                    className="glass-chrome pointer-events-auto flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[24px] rounded-b-none border border-white/15 p-5 shadow-2xl outline-none sm:rounded-[22px]"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-3">
                      <Dialog.Title className="font-display text-xl font-bold text-ink">
                        Edit · {editingItem.name}
                      </Dialog.Title>
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          aria-label="Close"
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition-transform active:scale-[0.95] cursor-pointer"
                        >
                          ×
                        </button>
                      </Dialog.Close>
                    </div>

                    <div className="mt-4 space-y-3.5 overflow-y-auto pr-1">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block text-xs font-semibold text-muted">
                          Item name
                          <input
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            aria-label="Edit item name"
                            className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
                          />
                        </label>

                        <div>
                          <span className="block text-xs font-semibold text-muted">
                            Category
                          </span>
                          <Select.Root
                            value={editCategory}
                            onValueChange={(val) =>
                              setEditCategory(val as MenuCategory)
                            }
                          >
                            <Select.Trigger
                              aria-label="Edit item category"
                              className="mt-1.5 flex h-11 w-full items-center justify-between rounded-lg border border-line bg-bg px-3 text-sm font-semibold text-ink outline-none transition-colors hover:border-gold/60 focus:border-gold cursor-pointer"
                            >
                              <Select.Value />
                              <Select.Icon className="text-muted">▾</Select.Icon>
                            </Select.Trigger>
                            <Select.Portal>
                              <Select.Content
                                position="popper"
                                sideOffset={6}
                                asChild
                              >
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  transition={{ duration: 0.16, ease: "easeOut" }}
                                  className="glass-chrome z-50 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[12px] border border-line p-1.5 shadow-2xl"
                                >
                                  <Select.Viewport className="space-y-1">
                                    {categories.map((c) => (
                                      <Select.Item
                                        key={c.id}
                                        value={c.id}
                                        className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-[8px] px-3 text-sm font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
                                      >
                                        <Select.ItemText>
                                          {c.label}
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
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <label className="block text-xs font-semibold text-muted">
                          Price (₹)
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={editPrice}
                            onChange={(e) =>
                              setEditPrice(
                                e.target.value.replace(/[^0-9]/g, "")
                              )
                            }
                            aria-label="Edit item price"
                            className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
                          />
                        </label>
                        <label className="block text-xs font-semibold text-muted">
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
                            className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
                          />
                        </label>
                        <label className="col-span-2 block text-xs font-semibold text-muted sm:col-span-1">
                          Discount (₹)
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={editSavingsRupees}
                            onChange={(e) =>
                              setEditSavingsRupees(
                                e.target.value.replace(/[^0-9]/g, "")
                              )
                            }
                            placeholder="0 (Save ₹)"
                            aria-label="Edit discount savings in rupees"
                            className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                        <label className="block text-xs font-semibold text-muted">
                          Description / deal note
                          <input
                            type="text"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            placeholder="Shown when customer taps the item"
                            aria-label="Edit item description"
                            className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base font-normal text-ink outline-none focus:border-gold sm:text-sm"
                          />
                        </label>
                        <div className="flex h-11 items-center gap-2.5 rounded-lg border border-line bg-bg px-3">
                          <Switch
                            size="sm"
                            isSelected={editIsVeg}
                            onChange={setEditIsVeg}
                            aria-label="Vegetarian item"
                          />
                          <span className="text-xs font-semibold text-ink">
                            {editIsVeg ? "Veg" : "Non-veg"}
                          </span>
                        </div>
                      </div>

                      <ProductImagePicker
                        instanceId={`edit-${editingItem.id}`}
                        itemName={editName}
                        icon={editIcon}
                        imageUrl={editImageUrl}
                        onChangeIcon={setEditIcon}
                        onChangeImageUrl={setEditImageUrl}
                      />
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-line/70 pt-3">
                      <button
                        type="button"
                        onClick={() => setArchiveTarget(editingItem)}
                        aria-label={`Remove ${editingItem.name} from menu`}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-danger/40 bg-danger/10 text-danger transition-colors hover:bg-danger/20 active:scale-[0.96] cursor-pointer"
                      >
                        <RiDeleteBinLine className="size-4" aria-hidden="true" />
                      </button>
                      <div className="flex flex-1 justify-end gap-2">
                        <Dialog.Close asChild>
                          <button
                            type="button"
                            disabled={submitting}
                            className="min-h-[44px] rounded-full border border-line px-4 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                          >
                            Cancel
                          </button>
                        </Dialog.Close>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="min-h-[44px] rounded-full bg-gold px-6 text-xs font-bold text-bg transition-transform active:scale-[0.97] disabled:opacity-60 cursor-pointer"
                        >
                          {submitting ? "Saving..." : "Save changes"}
                        </button>
                      </div>
                    </div>
                  </motion.form>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </AdminShell>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import type { MenuItem, Order, OrderStatus, ScreenInfo } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";

const KITCHEN_STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "paid", label: "New (Paid)" },
  { value: "accepted", label: "Order Accepted" },
  { value: "preparing", label: "Preparing" },
  { value: "ready", label: "Packed / Ready" },
  { value: "collected", label: "Handed Over" },
];

export default function StaffBoardPage() {
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [menuItems, setMenuItems] = React.useState<MenuItem[]>([]);
  const [screens, setScreens] = React.useState<ScreenInfo[]>([]);
  const [screenFilter, setScreenFilter] = React.useState<"all" | number>("all");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [lastSynced, setLastSynced] = React.useState<string>("");

  const fetchAll = React.useCallback(async () => {
    try {
      const [ordersRes, stockRes, screensRes] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/menu/stock", { cache: "no-store" }),
        fetch("/api/screens", { cache: "no-store" }),
      ]);
      if (ordersRes.ok) {
        const data = (await ordersRes.json()) as { orders: Order[] };
        setOrders(data.orders ?? []);
      }
      if (stockRes.ok) {
        const data = (await stockRes.json()) as { items: MenuItem[] };
        setMenuItems(data.items ?? []);
      }
      if (screensRes.ok) {
        const data = (await screensRes.json()) as { screens: ScreenInfo[] };
        setScreens(data.screens ?? []);
      }
      setLastSynced(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      setError(null);
    } catch {
      setError("Connection lost. Retrying...");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchAll();
    const interval = setInterval(() => void fetchAll(), 5000);
    const onVisible = () => {
      if (!document.hidden) void fetchAll();
    };
    const onOnline = () => void fetchAll();

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [fetchAll]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    const previous = orders;
    setOrders((curr) =>
      curr.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        setOrders(previous);
        setError("Could not update order. Reverted.");
      }
    } catch {
      setOrders(previous);
      setError("Network error. Reverted.");
    }
  };

  const handleStockToggle = async (itemId: string, inStock: boolean) => {
    const previous = menuItems;
    setMenuItems((curr) =>
      curr.map((m) => (m.id === itemId ? { ...m, inStock } : m))
    );

    try {
      const res = await fetch("/api/menu/stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, inStock }),
      });
      if (!res.ok) setMenuItems(previous);
    } catch {
      setMenuItems(previous);
    }
  };

  const visibleOrders =
    screenFilter === "all"
      ? orders
      : orders.filter((o) => o.screenNumber === screenFilter);

  const newOrders = visibleOrders.filter((o) => o.status === "paid");
  const preparingOrders = visibleOrders.filter(
    (o) =>
      o.status === "accepted" ||
      o.status === "preparing" ||
      o.status === "packing"
  );
  const readyOrders = visibleOrders.filter((o) => o.status === "ready");
  const collectedCount = orders.filter((o) => o.status === "collected").length;

  const renderOrderCard = (order: Order) => {
    const nextAction: { status: OrderStatus; label: string; green?: boolean } =
      order.status === "paid"
        ? { status: "accepted", label: "Accept order" }
        : order.status === "accepted"
        ? { status: "preparing", label: "Start preparing" }
        : order.status === "preparing" || order.status === "packing"
        ? { status: "ready", label: "Mark packed / ready" }
        : { status: "collected", label: "Handed over", green: true };

    return (
      <article
        key={order.id}
        className={[
          "rounded-xl border bg-surface p-4",
          order.status === "paid"
            ? "border-gold shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-gold)_35%,transparent)]"
            : "border-line",
        ].join(" ")}
      >
        <div className="flex items-baseline justify-between">
          <p
            className={[
              "font-display text-3xl font-bold",
              order.status === "ready" ? "text-ok" : "text-gold",
            ].join(" ")}
          >
            {order.token}
          </p>
          <span className="rounded-full bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-ink">
            Screen {order.screenNumber} · Seat {order.seatNumber}
          </span>
        </div>

        <p className="mt-1 text-sm font-semibold text-ink">
          {order.customerName}
        </p>

        <div className="my-3 space-y-0.5 border-y border-line py-2 text-sm text-muted">
          {order.items.map((item) => (
            <p key={item.itemId}>
              {item.quantity}× {item.name}
            </p>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleStatusChange(order.id, nextAction.status)}
            className={[
              "min-h-[44px] flex-1 rounded-lg py-2 text-sm font-bold text-bg cursor-pointer",
              nextAction.green ? "bg-ok" : "bg-gold",
            ].join(" ")}
          >
            {nextAction.label}
          </button>

          <select
            aria-label={`Change status for ${order.token}`}
            value={order.status}
            onChange={(e) =>
              handleStatusChange(order.id, e.target.value as OrderStatus)
            }
            className="h-[44px] rounded-lg border border-line bg-bg px-2 text-xs text-ink"
          >
            {KITCHEN_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader
        active="board"
        right={`${collectedCount} collected today${
          lastSynced ? ` · Synced ${lastSynced}` : ""
        }`}
      />

      {error && (
        <div
          role="alert"
          className="mx-4 mt-3 rounded-lg border border-danger bg-danger/15 px-4 py-2 text-sm text-ink"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 bg-surface/50 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScreenFilter("all")}
            className={[
              "min-h-[36px] rounded-full px-3.5 text-xs font-semibold cursor-pointer",
              screenFilter === "all"
                ? "bg-gold text-bg"
                : "border border-line bg-surface text-muted hover:text-ink",
            ].join(" ")}
          >
            All screens
          </button>
          {screens.map((s) => (
            <button
              key={s.screenNumber}
              type="button"
              onClick={() => setScreenFilter(s.screenNumber)}
              className={[
                "min-h-[36px] rounded-full px-3.5 text-xs font-semibold cursor-pointer",
                screenFilter === s.screenNumber
                  ? "bg-gold text-bg"
                  : "border border-line bg-surface text-muted hover:text-ink",
              ].join(" ")}
            >
              Screen {s.screenNumber}
              {s.orderingOpen ? ` · ${s.intervalInMinutes}m` : " · Closed"}
            </button>
          ))}
        </div>
      </div>

      <main className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_260px]">
        <section>
          <h2 className="mb-3 font-display text-lg font-bold">
            NEW / ACCEPT{" "}
            <span className="ml-2 text-muted">{newOrders.length}</span>
          </h2>
          <div className="space-y-3">
            {loading ? (
              <div className="h-32 animate-pulse rounded-xl bg-surface" />
            ) : newOrders.length === 0 ? (
              <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">
                No new orders waiting.
              </p>
            ) : (
              newOrders.map(renderOrderCard)
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-display text-lg font-bold">
            PREPARING{" "}
            <span className="ml-2 text-muted">{preparingOrders.length}</span>
          </h2>
          <div className="space-y-3">
            {preparingOrders.length === 0 ? (
              <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">
                Nothing being prepared.
              </p>
            ) : (
              preparingOrders.map(renderOrderCard)
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-display text-lg font-bold">
            PACKED / READY{" "}
            <span className="ml-2 text-muted">{readyOrders.length}</span>
          </h2>
          <div className="space-y-3">
            {readyOrders.length === 0 ? (
              <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">
                No orders on shelf.
              </p>
            ) : (
              readyOrders.map(renderOrderCard)
            )}
          </div>
        </section>

        <section className="h-fit rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">STOCK</h2>
            <Link
              href="/staff/inventory"
              className="text-xs font-semibold text-gold underline"
            >
              Manage qty ›
            </Link>
          </div>
          <div className="mt-2 divide-y divide-line">
            {menuItems.map((item) => (
              <label
                key={item.id}
                className="flex min-h-[44px] cursor-pointer items-center justify-between py-2.5 text-sm"
              >
                <span className="truncate pr-2">
                  {item.name}{" "}
                  <span className="text-xs text-muted">({item.stockQty})</span>
                </span>
                <input
                  type="checkbox"
                  checked={item.inStock}
                  onChange={(e) => handleStockToggle(item.id, e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-gold"
                />
              </label>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

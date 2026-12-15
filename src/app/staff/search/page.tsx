"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RiTicket2Line } from "@remixicon/react";
import { formatRupees, type Order } from "@/lib/types";
import { StaffHeader } from "@/components/StaffHeader";
import {
  Accordion,
  AccordionItem,
} from "@/components/base/accordion/accordion";
import { Chip } from "@/components/base/badges/chip";
import { SearchField } from "@/components/base/search-field/search-field";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { toast } from "@/components/base/toast/toast";
import { subscribeToTables } from "@/lib/realtime";

export default function StaffSearchPage() {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!query.trim()) {
      setDebouncedQuery("");
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(query), 180);
    return () => clearTimeout(timer);
  }, [query]);

  const loadOrders = React.useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/staff/login");
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { orders: Order[] };
        setOrders(data.orders ?? []);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [router]);

  React.useEffect(() => {
    void loadOrders();
    const unsubscribeRealtime = subscribeToTables(["orders"], () => {
      if (!document.hidden) void loadOrders();
    });
    return () => unsubscribeRealtime();
  }, [loadOrders]);

  const [todayIstYmd, setTodayIstYmd] = React.useState("");
  const istDateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
      }),
    []
  );

  React.useEffect(() => {
    setTodayIstYmd(istDateFmt.format(new Date()));
  }, [istDateFmt, orders]);

  const filtered = React.useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) {
      if (!todayIstYmd) return [];
      return orders.filter((o) => {
        if (o.status !== "collected") return false;
        const createdMs = Date.parse(o.createdAt);
        return (
          Number.isFinite(createdMs) &&
          istDateFmt.format(new Date(createdMs)) === todayIstYmd
        );
      });
    }
    const nq = q.replace(/[\s-]/g, "");
    const matches = (value: string) => {
      const lower = value.toLowerCase();
      return (
        lower.includes(q) ||
        (nq.length > 0 && lower.replace(/[\s-]/g, "").includes(nq))
      );
    };
    return orders.filter(
      (o) =>
        matches(o.token) ||
        matches(o.phone) ||
        matches(o.seatNumber) ||
        matches(o.customerName)
    );
  }, [orders, debouncedQuery, todayIstYmd, istDateFmt]);

  const markCollected = async (orderId: string) => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "collected" }),
      });
      if (res.ok) {
        const data = (await res.json()) as { order: Order };
        setOrders((curr) =>
          curr.map((o) => (o.id === orderId ? data.order : o))
        );
      } else {
        toast.error("Could not mark order collected");
      }
    } catch {
      toast.error("Network error while updating order");
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader active="search" right="Collected orders" />

      <main className="mx-auto w-full max-w-4xl space-y-4 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <SearchField
              aria-label="Search token, phone, seat, or name"
              placeholder="Search token, phone, seat, or name"
              shape="rounded"
              value={query}
              onChange={setQuery}
            />
          </div>
          <Chip variant="subtle" color="soft">
            {loading
              ? "Loading..."
              : `${filtered.length} ${
                  query.trim()
                    ? filtered.length === 1
                      ? "matching order"
                      : "matching orders"
                    : filtered.length === 1
                      ? "collected order"
                      : "collected orders"
                }`}
          </Chip>
        </div>

        {loading ? (
          <div role="status" aria-busy="true" aria-label="Loading collected orders" className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={`search-skel-${idx}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4"
              >
                <div className="space-y-2">
                  <Skeleton shape="text" className="h-5 w-28" />
                  <Skeleton shape="text" className="h-3.5 w-44" />
                </div>
                <Skeleton shape="rect" className="h-6 w-20 rounded-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">
            {query.trim()
              ? "No matching orders found."
              : "No collected orders yet."}
          </p>
        ) : (
          <Accordion variant="separated">
            {filtered.map((order) => {
              const isCollected = order.status === "collected";
              const itemPreview = order.items
                .map((i) => `${i.quantity}× ${i.name}`)
                .join(" · ");

              return (
                <AccordionItem
                  key={order.id}
                  id={order.id}
                  icon={RiTicket2Line}
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-lg font-bold text-gold">
                        {order.token}
                      </span>
                      <span className="text-sm font-semibold text-ink">
                        {order.customerName} · {order.movieName}
                      </span>
                      <Chip
                        variant="subtle"
                        color={isCollected ? "lime" : "yellow"}
                      >
                        <span className="capitalize">
                          {order.status.replace("_", " ")}
                        </span>
                      </Chip>
                    </span>
                  }
                  description={`Screen ${order.screenNumber} · Seat ${order.seatNumber} · ${order.phone} · ${itemPreview} · ${formatRupees(order.totalPaise)}`}
                >
                  <div className="space-y-3 pt-1 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span>
                        Pickup: During interval · {order.theatreName}
                      </span>
                      {order.upiRef && <span>UPI ref {order.upiRef}</span>}
                    </div>

                    <div className="space-y-1.5 border-y border-line/70 py-3">
                      {order.items.map((item) => (
                        <div
                          key={item.itemId}
                          className="flex justify-between"
                        >
                          <span>
                            {item.quantity} × {item.name}
                          </span>
                          <span className="font-semibold">
                            {formatRupees(item.lineTotalPaise)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between font-bold">
                      <span>Total paid</span>
                      <span className="text-gold">
                        {formatRupees(order.totalPaise)}
                      </span>
                    </div>

                    {!isCollected && (
                      <button
                        type="button"
                        onClick={() => markCollected(order.id)}
                        className="min-h-[44px] w-full rounded-xl bg-gold py-2.5 font-bold text-bg transition-transform active:scale-[0.98] cursor-pointer"
                      >
                        Handed over
                      </button>
                    )}
                  </div>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </main>
    </div>
  );
}

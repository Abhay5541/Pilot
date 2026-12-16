"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { subscribeToTables } from "@/lib/realtime";
import {
  RiAlertFill,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiCheckDoubleLine,
  RiCoinsFill,
  RiMovie2Line,
  RiRefund2Fill,
  RiSearchLine,
  RiShoppingBasket2Fill,
} from "@remixicon/react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import {
  formatRupees,
  type MenuItem,
  type Order,
  type ScreenInfo,
  type TheatreSettings,
} from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { Chip } from "@/components/base/badges/chip";
import { StatusDot } from "@/components/base/badges/status-dot";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { InputBase } from "@/components/base/input/input";
import { Pagination } from "@/components/base/pagination/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";

function statusChipColor(status: Order["status"]) {
  switch (status) {
    case "ready":
    case "collected":
      return "lime" as const;
    case "refunded":
    case "cancelled":
      return "rose" as const;
    case "preparing":
    case "packing":
    case "accepted":
    case "paid":
      return "cyan" as const;
    default:
      return "yellow" as const;
  }
}

export default function AdminDashboardPage() {
  const [mounted, setMounted] = React.useState(false);
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [screens, setScreens] = React.useState<ScreenInfo[]>([]);
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [settings, setSettings] = React.useState<TheatreSettings | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [lastSynced, setLastSynced] = React.useState<string>("");
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const inFlightRef = React.useRef(false);
  const [ordersExpanded, setOrdersExpanded] = React.useState(false);

  React.useEffect(() => {
    if (!search.trim()) {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => setDebouncedSearch(search), 180);
    return () => clearTimeout(timer);
  }, [search]);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 6,
  });

  const router = useRouter();
  const lastOrderUpdateRef = React.useRef<number>(0);
  const fetchAll = React.useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    let redirecting = false;
    try {
      const ordersUrl =
        lastOrderUpdateRef.current > 0
          ? `/api/orders?since=${lastOrderUpdateRef.current}`
          : "/api/orders";
      const [ordersRes, screensRes, stockRes, settingsRes] = await Promise.all([
        fetch(ordersUrl, { cache: "no-store" }),
        fetch("/api/screens", { cache: "no-store" }),
        fetch("/api/menu/stock", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (ordersRes.status === 401 || ordersRes.status === 403) {
        redirecting = true;
        router.replace("/admin/login");
        return;
      }
      if (ordersRes.status === 304) {
        // Unchanged in DB; skip JSON parse and state update
      } else if (ordersRes.ok) {
        const d = (await ordersRes.json()) as { orders: Order[] };
        const nextOrders = d.orders ?? [];
        setOrders(nextOrders);
        let maxTs = lastOrderUpdateRef.current;
        for (const o of nextOrders) {
          const ts = Date.parse(o.updatedAt);
          if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
        }
        lastOrderUpdateRef.current = maxTs;
      }
      if (screensRes.ok) {
        const d = (await screensRes.json()) as { screens: ScreenInfo[] };
        setScreens(d.screens ?? []);
      }
      if (stockRes.ok) {
        const d = (await stockRes.json()) as { items: MenuItem[] };
        setItems(d.items ?? []);
      }
      if (settingsRes.ok) {
        const d = (await settingsRes.json()) as { settings: TheatreSettings };
        setSettings(d.settings);
      }
      setLastSynced(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } catch {
      // Ignore transient poll/network errors; next interval retries
    } finally {
      inFlightRef.current = false;
      if (!redirecting) {
        setLoading(false);
      }
    }
  }, [router]);

  React.useEffect(() => {
    setMounted(true);
    void fetchAll();
    const unsubscribeRealtime = subscribeToTables(
      ["orders", "menu_items", "screens", "shows"],
      () => {
        if (!document.hidden) void fetchAll();
      }
    );
    const timer = setInterval(() => {
      if (!document.hidden) void fetchAll();
    }, 15000);
    const onVisible = () => {
      if (!document.hidden) void fetchAll();
    };
    const onOnline = () => void fetchAll();

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      unsubscribeRealtime();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [fetchAll]);

  const todaysOrders = React.useMemo(() => {
    if (!mounted) return [];
    const now = new Date();
    return orders.filter((o) => {
      const d = new Date(o.createdAt);
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    });
  }, [orders, mounted]);

  const todaysSalesPaise = todaysOrders
    .filter((o) => o.status !== "refunded" && o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalPaise, 0);
  const todaysPaidCount = todaysOrders.filter(
    (o) => o.status !== "refunded" && o.status !== "cancelled"
  ).length;
  const inKitchenCount = orders.filter(
    (o) =>
      o.status === "paid" ||
      o.status === "accepted" ||
      o.status === "preparing" ||
      o.status === "packing" ||
      o.status === "ready"
  ).length;
  const readyForPickupCount = orders.filter((o) => o.status === "ready").length;
  const refundRequestsCount = orders.filter(
    (o) =>
      o.refundRequested === true &&
      o.status !== "refunded" &&
      o.status !== "collected"
  ).length;
  const openScreensCount = screens.filter((s) => s.orderingOpen).length;
  const lowStockThreshold = settings?.lowStockThreshold ?? 5;
  const lowStockItems = items.filter(
    (m) => !m.inStock || m.stockQty <= lowStockThreshold
  );
  const refundAlerts = orders.filter(
    (o) =>
      o.refundRequested === true &&
      o.status !== "refunded" &&
      o.status !== "collected"
  );
  const alertsFade = useScrollFade();

  const filteredOrders = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.token.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.movieName.toLowerCase().includes(q)
    );
  }, [orders, debouncedSearch]);

  const columns = React.useMemo<ColumnDef<Order>[]>(
    () => [
      {
        accessorKey: "token",
        header: "Token",
        cell: ({ row }) => (
          <span className="font-display text-base font-bold text-gold">
            {row.original.token}
          </span>
        ),
      },
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-text-primary">
              {row.original.customerName}
            </p>
            <p className="text-xs text-text-tertiary">{row.original.phone}</p>
          </div>
        ),
      },
      {
        accessorKey: "screenNumber",
        header: "Screen & Seat",
        cell: ({ row }) => (
          <span className="text-sm text-text-secondary">
            Screen {row.original.screenNumber} · {row.original.seatNumber}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Chip variant="subtle" color={statusChipColor(row.original.status)}>
            <span className="capitalize">
              {row.original.status.replace("_", " ")}
            </span>
          </Chip>
        ),
      },
      {
        accessorKey: "totalPaise",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-semibold text-text-primary tabular-nums">
            {formatRupees(row.original.totalPaise)}
          </span>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: filteredOrders,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  return (
    <AdminShell active="dashboard">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">Dashboard</h1>
            <p className="mt-0.5 text-xs text-muted">
              Live theatre overview across screens, orders, inventory, and
              refund requests.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              title={lastSynced ? `Last synced at ${lastSynced}` : "Syncing"}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-ok/30 bg-ok/10 px-2.5 text-xs font-semibold text-ok"
            >
              <StatusDot color="green" halo className="animate-pulse" />
              <span>Live</span>
            </span>
            {settings?.pauseAllOrdering && (
              <Link
                href="/admin/settings"
                className="rounded-full border border-danger/50 bg-danger/15 px-4 py-1.5 text-xs font-bold text-danger"
              >
                Ordering paused globally
              </Link>
            )}
          </div>
        </div>

        {/* BoardUI KPI StatCards (footer variant for executive clarity) */}
        <StatCards
          variant="footer"
          columns={4}
          stats={
            [
              {
                icon: RiCoinsFill,
                tone: "orange",
                label: "Today's revenue",
                value: loading ? "—" : formatRupees(todaysSalesPaise),
                delta: `${todaysPaidCount} paid`,
                deltaColor: todaysSalesPaise > 0 ? "lime" : "neutral",
                caption: "Net today",
              },
              {
                icon: RiShoppingBasket2Fill,
                tone: "blue",
                label: "In kitchen now",
                value: loading ? "—" : String(inKitchenCount),
                delta:
                  readyForPickupCount > 0
                    ? `${readyForPickupCount} ready`
                    : "Queue clear",
                deltaColor: inKitchenCount > 0 ? "lime" : "neutral",
                caption: "Kitchen queue",
              },
              {
                icon: RiMovie2Line,
                tone: openScreensCount > 0 ? "emerald" : "blue",
                label: "Live screens",
                value: loading ? "—" : `${openScreensCount} of ${screens.length}`,
                delta: openScreensCount > 0 ? "Open now" : "All closed",
                deltaColor: openScreensCount > 0 ? "lime" : "rose",
                caption: "Ordering status",
              },
              {
                icon: RiRefund2Fill,
                tone: refundRequestsCount > 0 ? "pink" : "emerald",
                label: "Refund requests",
                value: loading ? "—" : String(refundRequestsCount),
                delta: refundRequestsCount > 0 ? "Needs review" : "Clear",
                deltaColor: refundRequestsCount > 0 ? "rose" : "lime",
                trend: refundRequestsCount > 0 ? "up" : "down",
                caption: "Awaiting review",
              },
            ] satisfies Stat[]
          }
        />

        {/* Live Screens */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Live screens</h2>
            <Link
              href="/admin/screens"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-gold/35 bg-gold/10 px-4 text-xs font-bold text-gold transition-all hover:border-gold/60 hover:bg-gold/20 active:scale-[0.96]"
            >
              <span>Edit showtimes</span>
              <span aria-hidden="true">›</span>
            </Link>
          </div>
          <div
            aria-busy={loading && screens.length === 0}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {loading && screens.length === 0 ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={`screen-skel-${idx}`}
                  className="rounded-xl border border-line bg-surface p-4"
                >
                  <div className="flex items-center justify-between">
                    <Skeleton shape="text" className="h-5 w-24" />
                    <Skeleton shape="rect" className="h-5 w-14 rounded-full" />
                  </div>
                  <Skeleton shape="text" className="mt-2.5 h-4 w-40" />
                  <Skeleton shape="text" className="mt-1.5 h-3 w-32" />
                </div>
              ))
            ) : (
              screens.map((s) => (
                <div
                  key={s.screenNumber}
                  className="rounded-xl border border-line bg-surface p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-bold text-gold">
                      Screen {s.screenNumber}
                    </span>
                    <span
                      className={[
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        s.orderingOpen
                          ? "bg-ok/20 text-ok"
                          : "bg-danger/20 text-danger",
                      ].join(" ")}
                    >
                      {s.orderingOpen ? "Open" : "Closed"}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-semibold text-ink">
                    {s.movieName}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {s.showTime
                      ? `Show ${s.showTime} · ${
                          s.intervalInMinutes > 0
                            ? `${s.intervalInMinutes}m to interval`
                            : "Interval passed"
                        }`
                      : "Ordering closed"}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Live Orders DataTable + Important Alerts */}
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <section className="rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-headline-medium text-text-primary">
                All orders ({filteredOrders.length})
              </h2>
              <div className="w-full sm:w-64">
                <InputBase
                  leadingIcon={RiSearchLine}
                  placeholder="Search token, name, phone..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                  }}
                />
              </div>
            </div>

            {!mounted || (loading && orders.length === 0) ? (
              <div
                role="status"
                aria-busy="true"
                aria-label="Loading orders"
                className="space-y-2.5 rounded-xl border border-separator-border bg-background-primary-default p-3"
              >
                <div className="grid grid-cols-5 gap-3 border-b border-separator-border pb-2.5">
                  <Skeleton shape="text" className="h-3.5 w-14" />
                  <Skeleton shape="text" className="h-3.5 w-16" />
                  <Skeleton shape="text" className="h-3.5 w-20" />
                  <Skeleton shape="text" className="h-3.5 w-14" />
                  <Skeleton shape="text" className="h-3.5 w-12" />
                </div>
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={`order-skel-${idx}`}
                    className="grid grid-cols-5 items-center gap-3 py-2"
                  >
                    <Skeleton shape="text" className="h-5 w-14" />
                    <Skeleton shape="text" className="h-4 w-20" />
                    <Skeleton shape="text" className="h-4 w-24" />
                    <Skeleton shape="rect" className="h-5 w-16 rounded-full" />
                    <Skeleton shape="text" className="h-4 w-12" />
                  </div>
                ))}
                <p className="pt-1 text-center text-xs text-text-tertiary">
                  Loading live orders…
                </p>
              </div>
            ) : (
              <Table size="sm" aria-label="Live orders table">
                <TableHeader>
                  {table.getHeaderGroups()[0]?.headers.map((header) => (
                    <TableColumn
                      key={header.id}
                      isRowHeader={header.column.id === "token"}
                      allowsSorting={header.column.getCanSort()}
                    >
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                      </button>
                    </TableColumn>
                  ))}
                </TableHeader>
                <TableBody
                  renderEmptyState={() => (
                    <div className="space-y-2 py-8 text-center text-sm text-text-tertiary">
                      <p>No matching orders found.</p>
                      {search.trim() && (
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:border-gold cursor-pointer"
                        >
                          Clear search
                        </button>
                      )}
                    </div>
                  )}
                >
                  {(ordersExpanded
                    ? table.getRowModel().rows
                    : table.getRowModel().rows.slice(0, 3)
                  ).map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {mounted && filteredOrders.length > 3 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  trailingIcon={
                    ordersExpanded ? RiArrowUpSLine : RiArrowDownSLine
                  }
                  onClick={() => {
                    setOrdersExpanded((prev) => !prev);
                    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                  }}
                >
                  {ordersExpanded
                    ? "Show less"
                    : `Expand (${filteredOrders.length - 3} more)`}
                </Button>
                {ordersExpanded && table.getPageCount() > 1 && (
                  <Pagination
                    page={pagination.pageIndex + 1}
                    totalPages={table.getPageCount()}
                    onChange={(page: number) =>
                      setPagination((prev) => ({ ...prev, pageIndex: page - 1 }))
                    }
                  />
                )}
              </div>
            )}
          </section>

          <section className="flex flex-col rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-headline-medium text-text-primary">
                  Important alerts
                </h2>
                <Chip
                  variant="bold"
                  color={
                    lowStockItems.length + refundAlerts.length > 0
                      ? "rose"
                      : "lime"
                  }
                >
                  {lowStockItems.length + refundAlerts.length}
                </Chip>
              </div>
              <Link
                href="/admin/menu"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-gold/35 bg-gold/10 px-4 text-xs font-bold text-gold transition-all hover:border-gold/60 hover:bg-gold/20 active:scale-[0.96]"
              >
                <span>Manage</span>
                <span aria-hidden="true">›</span>
              </Link>
            </div>

            {loading && items.length === 0 && orders.length === 0 ? (
              <div className="space-y-2.5" aria-busy="true">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={`alert-skel-${idx}`}
                    className="flex items-center gap-3 rounded-xl border border-separator-border bg-background-primary-default p-3.5"
                  >
                    <Skeleton shape="circle" className="size-8 shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton shape="text" className="h-3.5 w-36" />
                      <Skeleton shape="text" className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : lowStockItems.length === 0 && refundAlerts.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-separator-border bg-background-primary-default p-3.5 text-sm text-text-secondary">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ok/20 text-ok">
                  <RiCheckDoubleLine className="size-4" aria-hidden />
                </span>
                <span>All menu items are stocked and no refunds pending.</span>
              </div>
            ) : (
              <div className="relative max-h-[260px] overflow-hidden">
                <ScrollFade
                  progress={alertsFade.progress}
                  surfaceClassName="from-background-secondary-default"
                />
                <div
                  onScroll={alertsFade.onScroll}
                  className="max-h-[260px] space-y-2.5 overflow-y-auto pr-1"
                >
                  {refundAlerts.map((order) => (
                    <Link
                      key={order.id}
                      href="/admin/uncollected"
                      className="flex items-start gap-3 rounded-xl border border-separator-border bg-background-primary-default p-3 transition-colors hover:border-gold/50"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-danger/20 text-danger">
                        <RiRefund2Fill className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-text-primary">
                            Refund requested · {order.token}
                          </p>
                          <Chip variant="subtle" color="rose">
                            {formatRupees(order.totalPaise)}
                          </Chip>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-text-tertiary">
                          {order.customerName} · Screen {order.screenNumber} ·{" "}
                          {order.phone}
                        </p>
                      </div>
                    </Link>
                  ))}

                  {lowStockItems.map((item) => {
                    const out = !item.inStock || item.stockQty === 0;
                    return (
                      <Link
                        key={item.id}
                        href="/admin/menu"
                        className="flex items-start gap-3 rounded-xl border border-separator-border bg-background-primary-default p-3 transition-colors hover:border-gold/50"
                      >
                        <span
                          className={[
                            "grid size-8 shrink-0 place-items-center rounded-full",
                            out
                              ? "bg-danger/20 text-danger"
                              : "bg-gold/20 text-gold",
                          ].join(" ")}
                        >
                          <RiAlertFill className="size-4" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-text-primary">
                              {item.name}
                            </p>
                            <Chip
                              variant="subtle"
                              color={out ? "rose" : "yellow"}
                            >
                              {out ? "Sold out" : `${item.stockQty} left`}
                            </Chip>
                          </div>
                          <p className="mt-0.5 text-xs text-text-tertiary capitalize">
                            {item.category} · {formatRupees(item.pricePaise)}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </AdminShell>
  );
}

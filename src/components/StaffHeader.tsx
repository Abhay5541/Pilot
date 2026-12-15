"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  DialogTrigger as AriaDialogTrigger,
  Popover as AriaPopover,
} from "react-aria-components";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiLogoutBoxRLine, RiNotification3Line } from "@remixicon/react";
import type { MenuItem } from "@/lib/types";
import { useTheatreName } from "@/components/CartContext";
import { BrandMark } from "@/components/BrandMark";
import { toast } from "@/components/base/toast/toast";
import { subscribeToTables } from "@/lib/realtime";

const DEFAULT_LOW_STOCK_THRESHOLD = 5;

const STAFF_TABS = [
  { href: "/staff", key: "board", label: "Orders" },
  { href: "/staff/inventory", key: "inventory", label: "Inventory" },
] as const;

type StaffTabKey = "board" | "inventory" | "search" | "uncollected" | "login";

const StaffHeaderContext = React.createContext<{
  setRight: (value?: React.ReactNode) => void;
} | null>(null);

export function StaffLayoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [right, setRight] = React.useState<React.ReactNode | undefined>(
    undefined
  );

  const active: StaffTabKey =
    pathname === "/staff/login"
      ? "login"
      : pathname?.startsWith("/staff/inventory")
        ? "inventory"
        : pathname?.startsWith("/staff/search")
          ? "search"
          : pathname?.startsWith("/staff/uncollected")
            ? "uncollected"
            : "board";

  const value = React.useMemo(() => ({ setRight }), []);

  return (
    <StaffHeaderContext.Provider value={value}>
      <StaffHeaderView active={active} right={right} />
      {children}
    </StaffHeaderContext.Provider>
  );
}

export function StaffHeader({
  active = "board",
  right,
}: {
  active?: StaffTabKey;
  right?: React.ReactNode;
}) {
  const ctx = React.useContext(StaffHeaderContext);

  React.useEffect(() => {
    if (!ctx) return;
    ctx.setRight(right);
  }, [ctx, right]);

  if (ctx) {
    return null;
  }

  return <StaffHeaderView active={active} right={right} />;
}

function StaffHeaderView({
  active = "board",
  right,
}: {
  active?: StaffTabKey;
  right?: React.ReactNode;
}) {
  const router = useRouter();
  const theatreName = useTheatreName();
  const prefersReducedMotion = useReducedMotion();
  const [alertsOpen, setAlertsOpen] = React.useState(false);
  const [stockItems, setStockItems] = React.useState<MenuItem[]>([]);
  const [lowStockThreshold, setLowStockThreshold] = React.useState(
    DEFAULT_LOW_STOCK_THRESHOLD
  );
  const prevStatesRef = React.useRef<Map<string, "ok" | "low" | "out"> | null>(
    null
  );

  React.useEffect(() => {
    if (active === "login") return;

    let cancelled = false;
    const checkStock = async () => {
      try {
        const [res, settingsRes] = await Promise.all([
          fetch("/api/menu/stock", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
        ]);
        if (cancelled) return;
        let threshold = DEFAULT_LOW_STOCK_THRESHOLD;
        if (settingsRes.ok) {
          const sData = (await settingsRes.json()) as {
            settings?: { lowStockThreshold?: number };
          };
          if (typeof sData.settings?.lowStockThreshold === "number") {
            threshold = sData.settings.lowStockThreshold;
            setLowStockThreshold(threshold);
          }
        }
        if (!res.ok) return;
        const data = (await res.json()) as { items?: MenuItem[] };
        const list = data.items ?? [];
        setStockItems(list);

        const nextMap = new Map<string, "ok" | "low" | "out">();
        for (const item of list) {
          const state: "ok" | "low" | "out" =
            !item.inStock || item.stockQty === 0
              ? "out"
              : item.stockQty <= threshold
                ? "low"
                : "ok";
          nextMap.set(item.id, state);

          if (prevStatesRef.current) {
            const prevState = prevStatesRef.current.get(item.id);
            if (prevState && prevState !== state) {
              if (state === "out") {
                toast.error(`${item.name} is now Sold Out`);
              } else if (state === "low" && prevState === "ok") {
                toast.info(
                  `${item.name} is running low (${item.stockQty} left)`
                );
              }
            }
          }
        }
        prevStatesRef.current = nextMap;
      } catch {
        // Silent retry on next poll
      }
    };

    void checkStock();
    const unsubscribeRealtime = subscribeToTables(["menu_items"], () => {
      if (!document.hidden) void checkStock();
    });
    const timer = setInterval(() => void checkStock(), 10000);
    const onVisible = () => {
      if (!document.hidden) void checkStock();
    };
    const onOnline = () => void checkStock();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      unsubscribeRealtime();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [active]);

  const soldOutItems = React.useMemo(
    () => stockItems.filter((m) => !m.inStock || m.stockQty === 0),
    [stockItems]
  );
  const lowStockItems = React.useMemo(
    () =>
      stockItems.filter(
        (m) => m.inStock && m.stockQty > 0 && m.stockQty <= lowStockThreshold
      ),
    [stockItems, lowStockThreshold]
  );
  const alertCount = soldOutItems.length + lowStockItems.length;

  const handleLogout = async () => {
    try {
      await fetch("/api/logout?role=staff", { method: "POST" });
    } catch {
      // Redirect even if logout request fails offline
    } finally {
      router.push("/staff/login");
    }
  };
  return (
    <header className="w-full px-4 pt-3">
      <div className="glass-chrome mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/10 p-3 md:grid md:grid-cols-[1fr_auto_1fr]">
        <div className="min-w-0 md:justify-self-start">
          <BrandMark
            theatreName={theatreName}
            roleBadge="KITCHEN"
            description={
              active === "inventory"
                ? "Inventory & Stock"
                : active === "search"
                  ? "Collected Orders"
                  : active === "login"
                    ? "Staff Sign In"
                    : "Live Kitchen"
            }
            href="/staff"
          />
        </div>

        {active !== "login" ? (
          <nav
            aria-label="Kitchen navigation"
            className="order-3 flex w-full items-center justify-center gap-1 rounded-full border border-white/10 bg-bg/50 p-1 text-xs md:order-none md:w-auto"
          >
            {STAFF_TABS.map((tab) => {
              const isActive = active === tab.key;
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  className={[
                    "relative inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full px-4 font-semibold transition-colors md:flex-none",
                    isActive ? "text-bg" : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  {isActive && (
                    <motion.span
                      layoutId="staff-nav-pill"
                      transition={{
                        type: "spring",
                        bounce: 0.12,
                        duration: 0.32,
                      }}
                      className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : (
          <div className="hidden md:block" />
        )}

        <div className="flex items-center gap-2.5 md:justify-self-end">
          {right &&
            (typeof right === "string" ? (
              <span className="text-xs text-muted">{right}</span>
            ) : (
              right
            ))}
          {active !== "login" && (
            <AriaDialogTrigger isOpen={alertsOpen} onOpenChange={setAlertsOpen}>
              <AriaButton
                aria-label={`Stock alerts (${alertCount})`}
                className={[
                  "relative inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer outline-none",
                  soldOutItems.length > 0
                    ? "border-danger/60 bg-danger/15 text-danger"
                    : lowStockItems.length > 0
                      ? "border-gold/60 bg-gold/15 text-gold"
                      : "border-line text-muted hover:border-gold/50 hover:text-ink",
                ].join(" ")}
              >
                <RiNotification3Line className="h-4 w-4 shrink-0" aria-hidden="true" />
                {alertCount > 0 && (
                  <span
                    className={[
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                      soldOutItems.length > 0
                        ? "bg-danger text-ink"
                        : "bg-gold text-bg",
                    ].join(" ")}
                  >
                    {alertCount}
                  </span>
                )}
              </AriaButton>

              <AriaPopover
                placement="bottom end"
                offset={8}
                className="z-50 outline-none"
              >
                <AriaDialog aria-label="Kitchen stock alerts" className="outline-none">
                  <AnimatePresence>
                    {alertsOpen && (
                      <motion.div
                        initial={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 0.96, y: -4 }
                        }
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 0.96, y: -4 }
                        }
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.12 }
                            : { type: "spring", bounce: 0, duration: 0.24 }
                        }
                        className="glass-chrome w-72 origin-top-right rounded-2xl border border-white/15 bg-surface/95 p-3 shadow-2xl backdrop-blur-xl sm:w-80"
                      >
                        <div className="flex items-center justify-between border-b border-line/70 pb-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-ink">
                            Stock alerts
                          </span>
                          <span
                            className={[
                              "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                              soldOutItems.length > 0
                                ? "bg-danger/20 text-danger"
                                : lowStockItems.length > 0
                                  ? "bg-gold/20 text-gold"
                                  : "bg-ok/20 text-ok",
                            ].join(" ")}
                          >
                            {alertCount === 0 ? "All clear" : `${alertCount} items`}
                          </span>
                        </div>

                        {alertCount === 0 ? (
                          <p className="py-5 text-center text-xs text-muted">
                            All kitchen items are well stocked.
                          </p>
                        ) : (
                          <div className="mt-2 max-h-60 space-y-1.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {soldOutItems.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3 py-2 text-xs"
                              >
                                <span className="truncate font-semibold text-ink">
                                  {item.name}
                                </span>
                                <span className="shrink-0 rounded-full bg-danger/20 px-2 py-0.5 text-[11px] font-bold text-danger">
                                  Sold out
                                </span>
                              </div>
                            ))}
                            {lowStockItems.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-gold/35 bg-gold/10 px-3 py-2 text-xs"
                              >
                                <span className="truncate font-semibold text-ink">
                                  {item.name}
                                </span>
                                <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-bold tabular-nums text-gold">
                                  {item.stockQty} left
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <Link
                          href="/staff/inventory"
                          onClick={() => setAlertsOpen(false)}
                          className="mt-2.5 flex min-h-[38px] w-full items-center justify-center rounded-xl bg-gold/15 text-xs font-bold text-gold transition-colors hover:bg-gold/25"
                        >
                          Open Inventory ›
                        </Link>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </AriaDialog>
              </AriaPopover>
            </AriaDialogTrigger>
          )}
          {active !== "login" && (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-surface/80 px-3.5 text-xs font-semibold text-muted transition-all hover:border-white/20 hover:text-ink active:scale-[0.97] cursor-pointer"
            >
              <RiLogoutBoxRLine className="size-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

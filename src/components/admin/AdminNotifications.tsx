"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  RiAlertFill,
  RiCheckDoubleLine,
  RiCloseLine,
  RiMovie2Line,
  RiNotification3Fill,
  RiNotification3Line,
  RiPauseCircleFill,
  RiRefund2Fill,
  RiShoppingBasket2Fill,
  RiTimeLine,
  RiVolumeMuteLine,
  RiVolumeUpLine,
} from "@remixicon/react";
import { subscribeToTables } from "@/lib/realtime";
import {
  formatRupees,
  type MenuItem,
  type Order,
  type ScreenInfo,
  type TheatreSettings,
} from "@/lib/types";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";

const MUTED_STORAGE_KEY = "cuepop_admin_alerts_muted";
const DISMISSED_STORAGE_KEY = "cuepop_admin_dismissed_alerts";

interface AlertGroup {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  severity: "critical" | "warning";
  href: string;
  dismissible: boolean;
  fingerprint: string;
  icon: "paused" | "refunds" | "stock" | "delayed" | "uncollected" | "screens";
}

function playNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(880, now, 0.16);
    playTone(1174.66, now + 0.11, 0.24);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 600);
  } catch {
    // Ignore audio errors if blocked before user gesture
  }
}

function renderAlertIcon(icon: AlertGroup["icon"], severity: AlertGroup["severity"]) {
  const tone =
    severity === "critical"
      ? "bg-danger/20 text-danger"
      : "bg-gold/20 text-gold";

  const IconComp =
    icon === "paused"
      ? RiPauseCircleFill
      : icon === "refunds"
      ? RiRefund2Fill
      : icon === "stock"
      ? RiAlertFill
      : icon === "delayed"
      ? RiTimeLine
      : icon === "uncollected"
      ? RiShoppingBasket2Fill
      : RiMovie2Line;

  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tone}`}>
      <IconComp className="size-4" aria-hidden="true" />
    </span>
  );
}

export function AdminNotifications() {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [screens, setScreens] = React.useState<ScreenInfo[]>([]);
  const [items, setItems] = React.useState<MenuItem[]>([]);
  const [settings, setSettings] = React.useState<TheatreSettings | null>(null);
  const [muted, setMuted] = React.useState(false);
  const [dismissed, setDismissed] = React.useState<Record<string, string>>({});

  const inFlightRef = React.useRef(false);
  const initializedRef = React.useRef(false);
  const seenFingerprintsRef = React.useRef<Record<string, string>>({});
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const listFade = useScrollFade();

  React.useEffect(() => {
    setMounted(true);
    try {
      setMuted(localStorage.getItem(MUTED_STORAGE_KEY) === "1");
      const raw = localStorage.getItem(DISMISSED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed && typeof parsed === "object") setDismissed(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const fetchAlertsData = React.useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const [ordersRes, stockRes, screensRes, settingsRes] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/menu/stock", { cache: "no-store" }),
        fetch("/api/screens", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (ordersRes.ok) {
        const d = (await ordersRes.json()) as { orders?: Order[] };
        setOrders(d.orders ?? []);
      }
      if (stockRes.ok) {
        const d = (await stockRes.json()) as { items?: MenuItem[] };
        setItems(d.items ?? []);
      }
      if (screensRes.ok) {
        const d = (await screensRes.json()) as { screens?: ScreenInfo[] };
        setScreens(d.screens ?? []);
      }
      if (settingsRes.ok) {
        const d = (await settingsRes.json()) as { settings?: TheatreSettings };
        if (d.settings) setSettings(d.settings);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  React.useEffect(() => {
    void fetchAlertsData();
    const unsub = subscribeToTables(
      ["orders", "menu_items", "screens"],
      () => {
        if (!document.hidden) void fetchAlertsData();
      }
    );
    const timer = window.setInterval(() => {
      if (!document.hidden) void fetchAlertsData();
    }, 15000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, [fetchAlertsData]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const allGroups = React.useMemo<AlertGroup[]>(() => {
    if (!mounted) return [];
    const now = Date.now();
    const groups: AlertGroup[] = [];

    if (settings?.pauseAllOrdering) {
      groups.push({
        id: "paused",
        title: "All ordering paused",
        subtitle: "Emergency pause is active on all screens",
        badge: "Critical",
        severity: "critical",
        href: "/admin/settings",
        dismissible: false,
        fingerprint: "paused:1",
        icon: "paused",
      });
    }

    const refundAlerts = orders.filter(
      (o) =>
        o.refundRequested === true &&
        o.status !== "refunded" &&
        o.status !== "collected"
    );
    if (refundAlerts.length > 0) {
      const totalPaise = refundAlerts.reduce((s, o) => s + o.totalPaise, 0);
      const tokens = refundAlerts
        .slice(0, 3)
        .map((o) => o.token)
        .join(", ");
      groups.push({
        id: "refunds",
        title:
          refundAlerts.length === 1
            ? `Refund requested · ${refundAlerts[0].token}`
            : `${refundAlerts.length} refund requests`,
        subtitle:
          refundAlerts.length === 1
            ? `${refundAlerts[0].customerName} · Screen ${refundAlerts[0].screenNumber}`
            : `${tokens}${refundAlerts.length > 3 ? ` +${refundAlerts.length - 3} more` : ""} · Awaiting approval`,
        badge: formatRupees(totalPaise),
        severity: "critical",
        href: "/admin/uncollected",
        dismissible: false,
        fingerprint: `refunds:${refundAlerts.map((o) => o.id).join(",")}`,
        icon: "refunds",
      });
    }

    const lowThreshold = settings?.lowStockThreshold ?? 5;
    const soldOut = items.filter((m) => !m.inStock || m.stockQty === 0);
    const lowStock = items.filter(
      (m) => m.inStock && m.stockQty > 0 && m.stockQty <= lowThreshold
    );

    if (soldOut.length > 0) {
      const names = soldOut
        .slice(0, 2)
        .map((i) => i.name)
        .join(", ");
      groups.push({
        id: "soldout",
        title:
          soldOut.length === 1
            ? `${soldOut[0].name} is sold out`
            : `${soldOut.length} items sold out`,
        subtitle:
          soldOut.length === 1
            ? "Unavailable to guests · Restock in Menu"
            : `${names}${soldOut.length > 2 ? ` +${soldOut.length - 2} more` : ""}`,
        badge: `${soldOut.length} out`,
        severity: "critical",
        href: "/admin/menu",
        dismissible: true,
        fingerprint: `soldout:${soldOut.map((i) => i.id).join(",")}`,
        icon: "stock",
      });
    }

    if (lowStock.length > 0) {
      const names = lowStock
        .slice(0, 2)
        .map((i) => `${i.name} (${i.stockQty})`)
        .join(", ");
      groups.push({
        id: "lowstock",
        title:
          lowStock.length === 1
            ? `${lowStock[0].name} is low on stock`
            : `${lowStock.length} items low on stock`,
        subtitle: `${names}${lowStock.length > 2 ? ` +${lowStock.length - 2} more` : ""}`,
        badge: `${lowStock.length} low`,
        severity: "warning",
        href: "/admin/menu",
        dismissible: true,
        fingerprint: `lowstock:${lowStock.map((i) => `${i.id}:${i.stockQty}`).join(",")}`,
        icon: "stock",
      });
    }

    const delayed = orders.filter((o) => {
      if (
        o.status !== "paid" &&
        o.status !== "accepted" &&
        o.status !== "preparing"
      ) {
        return false;
      }
      const createdMs = Date.parse(o.createdAt);
      return Number.isFinite(createdMs) && now - createdMs >= 15 * 60 * 1000;
    });
    if (delayed.length > 0) {
      const tokens = delayed
        .slice(0, 3)
        .map((o) => o.token)
        .join(", ");
      groups.push({
        id: "delayed",
        title:
          delayed.length === 1
            ? `Order delayed (15m+) · ${delayed[0].token}`
            : `${delayed.length} orders delayed (15m+)`,
        subtitle: `${tokens}${delayed.length > 3 ? ` +${delayed.length - 3} more` : ""} · Check live orders`,
        badge: `${delayed.length}`,
        severity: "warning",
        href: "/admin/dashboard",
        dismissible: true,
        fingerprint: `delayed:${delayed.map((o) => o.id).join(",")}`,
        icon: "delayed",
      });
    }

    const uncollectedReady = orders.filter((o) => {
      if (o.status !== "ready" || o.refundRequested) return false;
      const readyMs = Date.parse(o.updatedAt || o.createdAt);
      return Number.isFinite(readyMs) && now - readyMs >= 15 * 60 * 1000;
    });
    if (uncollectedReady.length > 0) {
      const tokens = uncollectedReady
        .slice(0, 3)
        .map((o) => o.token)
        .join(", ");
      groups.push({
        id: "uncollected",
        title:
          uncollectedReady.length === 1
            ? `Order waiting at pickup · ${uncollectedReady[0].token}`
            : `${uncollectedReady.length} orders waiting at pickup`,
        subtitle: `${tokens}${uncollectedReady.length > 3 ? ` +${uncollectedReady.length - 3} more` : ""} · Ready 15m+`,
        badge: `${uncollectedReady.length}`,
        severity: "warning",
        href: "/admin/dashboard",
        dismissible: true,
        fingerprint: `uncollected:${uncollectedReady.map((o) => o.id).join(",")}`,
        icon: "uncollected",
      });
    }

    const orderingPaused = settings?.pauseAllOrdering === true;
    const screenAlerts = screens.filter(
      (s) =>
        s.showStatus === "none" ||
        (!orderingPaused && s.showStatus === "running" && !s.orderingOpen)
    );
    if (screenAlerts.length > 0) {
      const closedCount = screenAlerts.filter(
        (s) => s.showStatus === "running" && !s.orderingOpen
      ).length;
      const labels = screenAlerts
        .slice(0, 3)
        .map((s) => `Screen ${s.screenNumber}`)
        .join(", ");
      groups.push({
        id: "screens",
        title:
          closedCount > 0
            ? screenAlerts.length === 1
              ? `Screen ${screenAlerts[0].screenNumber} closed during show`
              : `${screenAlerts.length} screens closed during show`
            : screenAlerts.length === 1
              ? `Screen ${screenAlerts[0].screenNumber} has no showtimes`
              : `${screenAlerts.length} screens have no showtimes`,
        subtitle:
          closedCount > 0
            ? `${labels} · Check screen toggle`
            : `${labels} · Add a show so guests can order`,
        badge: `${screenAlerts.length}`,
        severity: closedCount > 0 ? "critical" : "warning",
        href: "/admin/screens",
        dismissible: true,
        fingerprint: `screens:${screenAlerts
          .map((s) => `${s.screenNumber}:${s.showStatus}:${s.orderingOpen}`)
          .join(",")}`,
        icon: "screens",
      });
    }

    return groups;
  }, [mounted, orders, items, screens, settings]);

  const visibleGroups = React.useMemo(
    () =>
      allGroups.filter(
        (g) => !g.dismissible || dismissed[g.id] !== g.fingerprint
      ),
    [allGroups, dismissed]
  );

  // Play soft chime only when a new critical alert (or new fingerprint) arrives after initial load
  React.useEffect(() => {
    if (!mounted) return;
    if (!initializedRef.current) {
      if (orders.length > 0 || items.length > 0 || screens.length > 0 || settings) {
        const initial: Record<string, string> = {};
        for (const g of allGroups) initial[g.id] = g.fingerprint;
        seenFingerprintsRef.current = initial;
        initializedRef.current = true;
      }
      return;
    }

    let hasNewUrgent = false;
    const nextSeen: Record<string, string> = {};
    for (const g of allGroups) {
      nextSeen[g.id] = g.fingerprint;
      const prev = seenFingerprintsRef.current[g.id];
      if (prev !== g.fingerprint && g.severity === "critical") {
        hasNewUrgent = true;
      }
    }
    seenFingerprintsRef.current = nextSeen;

    if (hasNewUrgent && !muted) {
      playNotificationChime();
    }
  }, [mounted, allGroups, orders.length, items.length, screens.length, settings, muted]);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTED_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const dismissGroup = (group: AlertGroup, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDismissed((prev) => {
      const next = { ...prev, [group.id]: group.fingerprint };
      try {
        localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const clearAllDismissible = () => {
    setDismissed((prev) => {
      const next = { ...prev };
      for (const g of visibleGroups) {
        if (g.dismissible) next[g.id] = g.fingerprint;
      }
      try {
        localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const hasCritical = visibleGroups.some((g) => g.severity === "critical");
  const hasDismissible = visibleGroups.some((g) => g.dismissible);
  const count = visibleGroups.length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${count > 0 ? ` (${count} active)` : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={[
          "relative inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border bg-surface/80 px-3 text-xs font-semibold transition-all active:scale-[0.97]",
          open
            ? "border-gold/60 text-ink"
            : "border-white/10 text-muted hover:border-white/20 hover:text-ink",
        ].join(" ")}
      >
        {open ? (
          <RiNotification3Fill className="size-4 text-gold" aria-hidden="true" />
        ) : (
          <RiNotification3Line className="size-4" aria-hidden="true" />
        )}

        {count > 0 && (
          <span
            className={[
              "ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-none tabular-nums",
              hasCritical ? "bg-danger text-white" : "bg-gold text-bg",
            ].join(" ")}
          >
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Admin notifications"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: -6 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: -6 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: "spring", bounce: 0, duration: 0.24 }
            }
            className="glass-chrome fixed inset-x-3 top-20 z-50 origin-top-right overflow-hidden rounded-2xl border border-white/10 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.88)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold tracking-tight text-ink">
                  Notifications
                </h2>
                {count > 0 && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-muted tabular-nums">
                    {count}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                {hasDismissible && (
                  <button
                    type="button"
                    onClick={clearAllDismissible}
                    className="min-h-[32px] cursor-pointer rounded-full px-2.5 text-[11px] font-semibold text-muted transition-colors hover:bg-white/10 hover:text-ink"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute alert chime" : "Mute alert chime"}
                  title={muted ? "Sound muted" : "Sound on"}
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-ink"
                >
                  {muted ? (
                    <RiVolumeMuteLine className="size-4" aria-hidden="true" />
                  ) : (
                    <RiVolumeUpLine className="size-4 text-gold" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {count === 0 ? (
              <div className="flex items-center gap-3 px-4 py-6 text-sm text-muted">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ok/20 text-ok">
                  <RiCheckDoubleLine className="size-4" aria-hidden="true" />
                </span>
                <span>All clear — no pending alerts or refunds.</span>
              </div>
            ) : (
              <div className="relative min-h-0 overflow-hidden">
                <ScrollFade
                  progress={listFade.progress}
                  surfaceClassName="from-surface"
                />
                <div
                  onScroll={listFade.onScroll}
                  className="max-h-[340px] divide-y divide-white/[0.06] overflow-y-auto"
                >
                  {visibleGroups.map((group) => (
                    <Link
                      key={group.id}
                      href={group.href}
                      onClick={() => setOpen(false)}
                      className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-white/[0.04]"
                    >
                      {renderAlertIcon(group.icon, group.severity)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-ink">
                            {group.title}
                          </p>
                          <span
                            className={[
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                              group.severity === "critical"
                                ? "bg-danger/15 text-danger"
                                : "bg-gold/15 text-gold",
                            ].join(" ")}
                          >
                            {group.badge}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {group.subtitle}
                        </p>
                      </div>
                      {group.dismissible && (
                        <button
                          type="button"
                          onClick={(e) => dismissGroup(group, e)}
                          aria-label={`Dismiss ${group.title}`}
                          className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-muted opacity-70 transition-opacity hover:bg-white/10 hover:text-ink hover:opacity-100"
                        >
                          <RiCloseLine className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

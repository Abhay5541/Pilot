"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { subscribeToAllOrders } from "@/lib/realtime";
import {
  RiArrowGoBackLine,
  RiCheckDoubleLine,
  RiEditLine,
  RiPrinterLine,
  RiRestaurantLine,
  RiShoppingBag3Line,
  RiVolumeMuteLine,
  RiVolumeUpLine,
  RiWifiOffLine,
} from "@remixicon/react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  formatRupees,
  type Order,
  type OrderStatus,
  type ScreenInfo,
  type TheatreSettings,
} from "@/lib/types";
import { PrintableBill } from "@/components/PrintableBill";
import { StaffHeader } from "@/components/StaffHeader";
import { StatusDot } from "@/components/base/badges/status-dot";
import { SearchField } from "@/components/base/search-field/search-field";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { toast } from "@/components/base/toast/toast";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";

export default function StaffBoardPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const uncollectedFade = useScrollFade();
  const collectedFade = useScrollFade();
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [screens, setScreens] = React.useState<ScreenInfo[]>([]);
  const [screenFilter, setScreenFilter] = React.useState<"all" | number>("all");
  const [uncollectedOpen, setUncollectedOpen] = React.useState(false);
  const [collectedOpen, setCollectedOpen] = React.useState(false);
  const [collectedQuery, setCollectedQuery] = React.useState("");
  const [recentOrderIds, setRecentOrderIds] = React.useState<Set<string>>(
    () => new Set()
  );
  const [confirmHandoverOrder, setConfirmHandoverOrder] =
    React.useState<Order | null>(null);
  const [handoverSubmitting, setHandoverSubmitting] = React.useState(false);
  const [editContactOrder, setEditContactOrder] = React.useState<Order | null>(
    null
  );
  const [editSeat, setEditSeat] = React.useState("");
  const [editPhone, setEditPhone] = React.useState("");
  const [savingContact, setSavingContact] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isOffline, setIsOffline] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(false);
  const [autoPrintOnReady, setAutoPrintOnReady] = React.useState(false);
  const [theatreSettings, setTheatreSettings] =
    React.useState<TheatreSettings | null>(null);
  const [printOrder, setPrintOrder] = React.useState<Order | null>(null);
  const [lastSynced, setLastSynced] = React.useState<string>("");
  const lastOrderUpdateRef = React.useRef<number>(0);
  const seenPaidIdsRef = React.useRef<Set<string> | null>(null);
  const soundEnabledRef = React.useRef(false);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const inFlightMutationsRef = React.useRef(0);
  const inFlightFetchRef = React.useRef(false);
  const consecutiveErrorsRef = React.useRef(0);

  React.useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  React.useEffect(() => {
    try {
      setIsOffline(!navigator.onLine);
      const saved = window.localStorage.getItem("cuepop_staff_sound_v1");
      if (saved === "1") setSoundEnabled(true);
      const savedPrint = window.localStorage.getItem(
        "cuepop_staff_autoprint_v1"
      );
      if (savedPrint === "1") setAutoPrintOnReady(true);
    } catch {
      // Ignore storage/navigator errors
    }
    void fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { settings?: TheatreSettings } | null) => {
        if (data?.settings) setTheatreSettings(data.settings);
      })
      .catch(() => undefined);
  }, []);

  const triggerPrintBill = React.useCallback((order: Order) => {
    setPrintOrder(order);
    const cleanup = () => {
      document.body.classList.remove("printing-thermal-bill");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.setTimeout(() => {
      document.body.classList.add("printing-thermal-bill");
      window.print();
      window.setTimeout(cleanup, 1500);
    }, 90);
  }, []);

  const toggleAutoPrint = () => {
    hapticTap();
    setAutoPrintOnReady((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "cuepop_staff_autoprint_v1",
          next ? "1" : "0"
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const getOrUnlockAudioContext = React.useCallback(async () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === "suspended") {
      try {
        await audioCtxRef.current.resume();
      } catch {
        // Ignore if browser still requires a direct user gesture
      }
    }
    return audioCtxRef.current;
  }, []);

  React.useEffect(() => {
    if (!soundEnabled) return;
    const unlockOnGesture = () => {
      void getOrUnlockAudioContext();
    };
    window.addEventListener("pointerdown", unlockOnGesture, { passive: true });
    window.addEventListener("keydown", unlockOnGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
    };
  }, [soundEnabled, getOrUnlockAudioContext]);

  const playOrderChime = React.useCallback(async () => {
    try {
      const ctx = await getOrUnlockAudioContext();
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;

      const playBell = (
        freq: number,
        startOffset: number,
        duration: number,
        peakGain = 0.36
      ) => {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = "sine";
        osc2.type = "triangle";
        osc1.frequency.setValueAtTime(freq, now + startOffset);
        osc2.frequency.setValueAtTime(freq * 2, now + startOffset);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.25, now + startOffset);

        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);

        osc1.connect(gain);
        osc2.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now + startOffset);
        osc2.start(now + startOffset);
        osc1.stop(now + startOffset + duration);
        osc2.stop(now + startOffset + duration);
      };

      // Rising 4-note POS chime (C6 -> E6 -> G6 -> C7)
      playBell(1046.5, 0, 0.22, 0.36);
      playBell(1318.51, 0.11, 0.24, 0.38);
      playBell(1567.98, 0.22, 0.26, 0.4);
      playBell(2093.0, 0.34, 0.55, 0.44);
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }, [getOrUnlockAudioContext]);

  const fetchAll = React.useCallback(async () => {
    if (inFlightFetchRef.current) return;
    inFlightFetchRef.current = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const ordersUrl =
        lastOrderUpdateRef.current > 0
          ? `/api/orders?scope=active&since=${lastOrderUpdateRef.current}`
          : "/api/orders?scope=active";
      const ordersPromise = (async () => {
        const ordersRes = await fetch(ordersUrl, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (ordersRes.status === 401) {
          router.replace("/staff/login");
          return "unauthorized" as const;
        }
        if (ordersRes.status === 304) {
          // Unchanged in DB; skip JSON parse and state update
          return "ok" as const;
        }
        if (ordersRes.ok) {
          const data = (await ordersRes.json()) as { orders: Order[] };
          const nextOrders = data.orders ?? [];
          const paidIds = new Set(
            nextOrders.filter((o) => o.status === "paid").map((o) => o.id)
          );
          if (seenPaidIdsRef.current !== null) {
            const newlyArrivedIds: string[] = [];
            for (const id of paidIds) {
              if (!seenPaidIdsRef.current.has(id)) {
                newlyArrivedIds.push(id);
              }
            }
            if (newlyArrivedIds.length > 0) {
              setRecentOrderIds((prev) => {
                const next = new Set(prev);
                for (const id of newlyArrivedIds) next.add(id);
                return next;
              });
              window.setTimeout(() => {
                setRecentOrderIds((prev) => {
                  const next = new Set(prev);
                  for (const id of newlyArrivedIds) next.delete(id);
                  return next;
                });
              }, 2200);
            }
            if (newlyArrivedIds.length > 0 && soundEnabledRef.current) {
              void playOrderChime();
              if (
                typeof Notification !== "undefined" &&
                Notification.permission === "granted"
              ) {
                new Notification("New Paid Order!", {
                  body: "A new snack order is waiting in the kitchen.",
                });
              }
            }
          }
          seenPaidIdsRef.current = paidIds;
          // Skip overwriting optimistic state while a status/refund PATCH is in-flight
          if (inFlightMutationsRef.current === 0) {
            setOrders(nextOrders);
            let maxTs = lastOrderUpdateRef.current;
            for (const o of nextOrders) {
              const ts = Date.parse(o.updatedAt);
              if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
            }
            lastOrderUpdateRef.current = maxTs;
          }
          setLoading(false);
          return "ok" as const;
        }
        return "error" as const;
      })();

      const screensPromise = (async () => {
        const screensRes = await fetch("/api/screens", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (screensRes.status === 401) {
          router.replace("/staff/login");
          return "unauthorized" as const;
        }
        if (screensRes.ok) {
          const data = (await screensRes.json()) as { screens: ScreenInfo[] };
          setScreens(data.screens ?? []);
          return "ok" as const;
        }
        return "error" as const;
      })();

      const [ordersStatus, screensStatus] = await Promise.all([
        ordersPromise,
        screensPromise,
      ]);
      if (ordersStatus === "unauthorized" || screensStatus === "unauthorized") {
        return;
      }
      setLastSynced(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      consecutiveErrorsRef.current = 0;
      setError(null);
    } catch {
      consecutiveErrorsRef.current += 1;
      if (consecutiveErrorsRef.current >= 2 || (typeof navigator !== "undefined" && !navigator.onLine)) {
        setError("Connection lost. Retrying...");
      }
    } finally {
      clearTimeout(timeoutId);
      inFlightFetchRef.current = false;
      setLoading(false);
    }
  }, [playOrderChime, router]);

  React.useEffect(() => {
    void fetchAll();
    const unsubscribeRealtime = subscribeToAllOrders(() => void fetchAll());
    const interval = setInterval(() => {
      if (!document.hidden) void fetchAll();
    }, 10000);
    const onVisible = () => {
      if (!document.hidden) void fetchAll();
    };
    const onOnline = () => {
      setIsOffline(false);
      void fetchAll();
    };
    const onOffline = () => setIsOffline(true);

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      unsubscribeRealtime();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [fetchAll, playOrderChime]);

  const handleStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus
  ): Promise<boolean> => {
    const previous = orders;
    inFlightMutationsRef.current += 1;
    setOrders((curr) =>
      curr.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.status === 401 || res.status === 403) {
        router.replace("/staff/login");
        return false;
      }
      if (!res.ok) {
        setOrders(previous);
        setError("Could not update order. Reverted.");
        return false;
      }
      return true;
    } catch {
      setOrders(previous);
      setError("Network error. Reverted.");
      return false;
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
    }
  };

  const handleRequestRefund = async (orderId: string) => {
    const previous = orders;
    inFlightMutationsRef.current += 1;
    setOrders((curr) =>
      curr.map((o) =>
        o.id === orderId ? { ...o, refundRequested: true } : o
      )
    );

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refundRequested: true }),
      });
      if (!res.ok) {
        setOrders(previous);
        setError("Could not send refund request. Reverted.");
        toast.error("Could not send refund request");
      } else {
        toast.success("Refund request sent to Admin");
      }
    } catch {
      setOrders(previous);
      setError("Network error. Reverted.");
      toast.error("Network error while sending request");
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
    }
  };

  const isOrderUncollected = (order: Order) => {
    const isActive =
      order.status === "paid" ||
      order.status === "accepted" ||
      order.status === "preparing" ||
      order.status === "packing" ||
      order.status === "ready";
    if (!isActive || order.refundRequested) return false;
    const screen = screens.find((s) => s.screenNumber === order.screenNumber);
    return Boolean(screen && screen.intervalInMinutes === 0);
  };

  const uncollectedOrders = orders.filter(isOrderUncollected);

  const screenByNumber = React.useMemo(
    () => new Map(screens.map((s) => [s.screenNumber, s])),
    [screens]
  );

  const visibleOrders = (
    screenFilter === "all"
      ? orders
      : orders.filter((o) => o.screenNumber === screenFilter)
  )
    .filter((o) => !o.refundRequested && !isOrderUncollected(o))
    .slice()
    .sort((a, b) => {
      const aScreen = screenByNumber.get(a.screenNumber);
      const bScreen = screenByNumber.get(b.screenNumber);
      const aInterval = aScreen ? aScreen.intervalInMinutes : Number.MAX_SAFE_INTEGER;
      const bInterval = bScreen ? bScreen.intervalInMinutes : Number.MAX_SAFE_INTEGER;
      if (aInterval !== bInterval) return aInterval - bInterval;
      return Date.parse(a.createdAt) - Date.parse(b.createdAt);
    });

  const newOrders = visibleOrders.filter((o) => o.status === "paid");
  const otherScreenActiveCount =
    screenFilter === "all"
      ? 0
      : orders.filter(
          (o) =>
            o.screenNumber !== screenFilter &&
            !o.refundRequested &&
            !isOrderUncollected(o) &&
            (o.status === "paid" ||
              o.status === "accepted" ||
              o.status === "preparing" ||
              o.status === "packing" ||
              o.status === "ready")
        ).length;
  const preparingOrders = visibleOrders.filter(
    (o) =>
      o.status === "accepted" ||
      o.status === "preparing" ||
      o.status === "packing"
  );
  const readyOrders = visibleOrders.filter((o) => o.status === "ready");
  const istDateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
      }),
    []
  );
  const [todayIstYmd, setTodayIstYmd] = React.useState("");

  React.useEffect(() => {
    setTodayIstYmd(istDateFmt.format(new Date()));
  }, [istDateFmt, orders]);

  const collectedOrdersToday = React.useMemo(() => {
    if (!todayIstYmd) return [];
    return orders
      .filter((o) => {
        if (o.status !== "collected") return false;
        const createdMs = Date.parse(o.createdAt);
        return (
          Number.isFinite(createdMs) &&
          istDateFmt.format(new Date(createdMs)) === todayIstYmd
        );
      })
      .sort(
        (a, b) =>
          Date.parse(b.updatedAt || b.createdAt) -
          Date.parse(a.updatedAt || a.createdAt)
      );
  }, [orders, todayIstYmd, istDateFmt]);

  const collectedCount = collectedOrdersToday.length;

  const visibleCollectedOrders = React.useMemo(() => {
    const q = collectedQuery.trim().toLowerCase();
    if (!q) return collectedOrdersToday;
    const nq = q.replace(/[\s-]/g, "");
    const matches = (value: string) => {
      const lower = value.toLowerCase();
      return (
        lower.includes(q) ||
        (nq.length > 0 && lower.replace(/[\s-]/g, "").includes(nq))
      );
    };
    return collectedOrdersToday.filter(
      (o) =>
        matches(o.token) ||
        matches(o.phone) ||
        matches(o.seatNumber) ||
        matches(o.customerName)
    );
  }, [collectedOrdersToday, collectedQuery]);

  const collectedTimeFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "numeric",
        minute: "2-digit",
      }),
    []
  );

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editContactOrder || savingContact) return;
    setSavingContact(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(editContactOrder.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            seatNumber: editSeat.trim().toUpperCase(),
            phone: editPhone.trim(),
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { order: Order };
        setOrders((curr) =>
          curr.map((o) => (o.id === editContactOrder.id ? data.order : o))
        );
        toast.success(`Updated details for ${editContactOrder.token}`);
        setEditContactOrder(null);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Could not update order details");
      }
    } catch {
      toast.error("Network error updating order details");
    } finally {
      setSavingContact(false);
    }
  };

  const renderColumnSkeleton = () => (
    <div className="space-y-2 rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <Skeleton shape="text" className="h-7 w-16" />
        <Skeleton shape="rect" className="h-5 w-20 rounded-full" />
      </div>
      <Skeleton shape="text" className="h-4 w-36" />
      <Skeleton shape="text" className="h-3.5 w-48" />
      <Skeleton shape="rect" className="mt-2 h-11 w-full rounded-lg" />
    </div>
  );

  const renderOrderCard = (order: Order) => {
    const nextAction: { status: OrderStatus; label: string; green?: boolean } =
      order.status === "paid"
        ? { status: "accepted", label: "Accept order" }
        : order.status === "accepted"
        ? { status: "preparing", label: "Start preparing" }
        : order.status === "preparing" || order.status === "packing"
        ? { status: "ready", label: "Mark packed / ready" }
        : { status: "collected", label: "Handed over", green: true };

    const prevStatus: OrderStatus | null =
      order.status === "accepted"
        ? "paid"
        : order.status === "preparing"
          ? "accepted"
          : order.status === "packing"
            ? "preparing"
            : order.status === "ready"
              ? "preparing"
              : null;

    return (
      <motion.article
        key={order.id}
        layout
        layoutId={order.id}
        exit={
          prefersReducedMotion
            ? { opacity: 0 }
            : { opacity: 0, scale: 0.96 }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0.01 }
            : {
                layout: { type: "spring", bounce: 0, duration: 0.26 },
                opacity: { duration: 0.16 },
              }
        }
        className={[
          "rounded-xl border bg-surface p-4 transition-[border-color,box-shadow,background-color] duration-500",
          recentOrderIds.has(order.id)
            ? "border-gold bg-gold/[0.07] ring-2 ring-gold/60"
            : order.status === "paid"
              ? "border-gold shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-gold)_35%,transparent)]"
              : "border-line",
        ].join(" ")}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            className={[
              "font-display text-3xl font-bold",
              order.status === "ready" ? "text-ok" : "text-gold",
            ].join(" ")}
          >
            {order.token}
          </p>
          {(() => {
            const scr = screenByNumber.get(order.screenNumber);
            const mins = scr && scr.orderingOpen && scr.intervalInMinutes > 0 ? scr.intervalInMinutes : null;
            const urgent = mins !== null && mins <= 10;
            return (
              <span
                className={[
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
                  urgent
                    ? "border border-danger/40 bg-danger/15 text-danger"
                    : "bg-surface-elevated text-ink",
                ].join(" ")}
              >
                <span>
                  Screen {order.screenNumber} · Seat {order.seatNumber}
                </span>
                {mins !== null && (
                  <>
                    <span aria-hidden="true" className="opacity-40">
                      ·
                    </span>
                    <span className={urgent ? "font-bold" : "font-bold text-gold"}>
                      {mins}m
                    </span>
                  </>
                )}
              </span>
            );
          })()}
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold text-ink">
            {order.customerName}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditContactOrder(order);
              setEditSeat(order.seatNumber);
              setEditPhone(order.phone);
            }}
            aria-label={`Edit seat or phone for ${order.token}`}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-line bg-surface-elevated px-3 text-xs font-semibold text-muted transition-colors hover:border-gold/50 hover:text-gold cursor-pointer"
          >
            <RiEditLine className="size-3" aria-hidden="true" />
            <span>Edit seat</span>
          </button>
        </div>

        <div className="my-3 space-y-1.5 rounded-xl bg-bg/55 px-3 py-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
            <span>Items to pack</span>
            <span className="tabular-nums text-ink">
              {order.items.reduce((sum, i) => sum + i.quantity, 0)}{" "}
              {order.items.reduce((sum, i) => sum + i.quantity, 0) === 1
                ? "item"
                : "items"}
            </span>
          </div>
          <div className="space-y-1.5">
            {order.items.map((item, idx) => (
              <div
                key={`${item.itemId}-${idx}`}
                className="flex items-center gap-2 text-sm"
              >
                <span
                  className={[
                    "inline-flex min-w-[2rem] shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 text-xs tabular-nums",
                    item.quantity >= 2
                      ? "bg-gold/15 font-bold text-gold"
                      : "bg-surface-elevated font-semibold text-ink",
                  ].join(" ")}
                >
                  {item.quantity}×
                </span>
                <span className="min-w-0 flex-1 font-medium text-ink">
                  {item.name}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              triggerPrintBill(order);
            }}
            aria-label={`Print bag tag for ${order.token}`}
            title="Print bill / bag tag"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line bg-surface-elevated text-muted transition-all hover:border-gold/50 hover:text-gold active:scale-[0.96] cursor-pointer"
          >
            <RiPrinterLine className="size-4" aria-hidden="true" />
          </button>
          {prevStatus && (
            <button
              type="button"
              onClick={() => {
                hapticTap();
                void handleStatusChange(order.id, prevStatus);
              }}
              aria-label={`Step back ${order.token} to ${prevStatus}`}
              title="Step back"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line bg-surface-elevated text-muted transition-all hover:border-gold/50 hover:text-gold active:scale-[0.96] cursor-pointer"
            >
              <RiArrowGoBackLine className="size-4" aria-hidden="true" />
            </button>
          )}
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            onClick={() => {
              if (nextAction.status === "collected") {
                hapticTap();
                setConfirmHandoverOrder(order);
              } else {
                if (nextAction.status === "ready" && autoPrintOnReady) {
                  triggerPrintBill(order);
                }
                void handleStatusChange(order.id, nextAction.status);
              }
            }}
            className={[
              "min-h-[44px] flex-1 rounded-lg py-2 text-sm font-bold text-bg cursor-pointer",
              nextAction.green ? "bg-ok" : "bg-gold",
            ].join(" ")}
          >
            {nextAction.label}
          </motion.button>
        </div>
      </motion.article>
    );
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader
        active="board"
        right={
          <span
            title={lastSynced ? `Last synced at ${lastSynced}` : "Syncing"}
            className={[
              "inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold",
              isOffline || error
                ? "border-danger/40 bg-danger/15 text-danger"
                : "border-ok/30 bg-ok/10 text-ok",
            ].join(" ")}
          >
            <StatusDot
              color={isOffline || error ? "yellow" : "green"}
              halo
              className={!isOffline && !error ? "animate-pulse" : undefined}
            />
            <span>{isOffline ? "Offline" : error ? "Retrying" : "Live"}</span>
          </span>
        }
      />

      <AnimatePresence initial={false}>
        {isOffline && (
          <motion.div
            key="staff-offline-banner"
            role="status"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ type: "spring", bounce: 0, duration: 0.24 }}
            className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-gold/45 bg-gold/15 px-4 py-2.5 text-sm font-medium text-ink"
          >
            <RiWifiOffLine className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <span>
              Offline — Reconnecting. New orders will appear automatically once Wi-Fi returns.
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {error && !isOffline && (
        <div
          role="alert"
          className="mx-4 mt-3 rounded-lg border border-danger bg-danger/15 px-4 py-2 text-sm text-ink"
        >
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 px-4">
        <div
          role="group"
          aria-label="Filter by screen"
          className="glass-chrome inline-flex max-w-full snap-x snap-mandatory items-center gap-1 overflow-x-auto rounded-full border border-white/10 p-1.5 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={() => setScreenFilter("all")}
            className={[
              "relative shrink-0 snap-start min-h-[36px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors",
              screenFilter === "all"
                ? "text-bg"
                : "text-muted hover:text-ink",
            ].join(" ")}
          >
            {screenFilter === "all" && (
              <motion.span
                layoutId="staff-screen-pill"
                transition={{ type: "spring", bounce: 0.12, duration: 0.32 }}
                className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
              />
            )}
            <span className="relative z-10">All screens</span>
          </button>
          {loading && screens.length === 0
            ? [1, 2, 3].map((n) => (
                <Skeleton
                  key={n}
                  shape="rect"
                  className="h-9 w-24 shrink-0 rounded-full"
                />
              ))
            : screens.map((s) => {
            const isActive = screenFilter === s.screenNumber;
            return (
              <button
                key={s.screenNumber}
                type="button"
                onClick={() => setScreenFilter(s.screenNumber)}
                className={[
                  "relative shrink-0 snap-start min-h-[36px] rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors",
                  isActive ? "text-bg" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {isActive && (
                  <motion.span
                    layoutId="staff-screen-pill"
                    transition={{ type: "spring", bounce: 0.12, duration: 0.32 }}
                    className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                  />
                )}
                <span className="relative z-10">
                  Screen {s.screenNumber}
                  {s.orderingOpen ? ` · ${s.intervalInMinutes}m` : s.autoSchedule === false ? " · Paused" : !s.activeShowId ? " · No show" : " · Closed"}
                </span>
              </button>
            );
          })}
        </div>

        <motion.button
          type="button"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
          transition={{ type: "spring", bounce: 0, duration: 0.16 }}
          onClick={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            try {
              window.localStorage.setItem("cuepop_staff_sound_v1", next ? "1" : "0");
            } catch {
              // Ignore storage errors
            }
            if (next) {
              void playOrderChime();
              if (
                typeof Notification !== "undefined" &&
                Notification.permission === "default"
              ) {
                void Notification.requestPermission();
              }
            }
          }}
          aria-pressed={soundEnabled}
          className={[
            "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold cursor-pointer transition-colors",
            soundEnabled
              ? "border-ok/45 bg-ok/15 text-ok hover:bg-ok/25"
              : "border-line bg-surface text-muted hover:text-ink",
          ].join(" ")}
        >
          {soundEnabled ? (
            <RiVolumeUpLine className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <RiVolumeMuteLine className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{soundEnabled ? "Chime On" : "Chime Off"}</span>
        </motion.button>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            setCollectedQuery("");
            setCollectedOpen(true);
          }}
          className={[
            "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-bold cursor-pointer transition-colors",
            collectedCount > 0
              ? "border-ok/35 bg-ok/10 text-ok hover:bg-ok/20"
              : "border-line bg-surface text-muted hover:text-ink",
          ].join(" ")}
        >
          <RiCheckDoubleLine className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Collected today</span>
          <span className="rounded-full bg-bg/70 px-2 py-0.5 text-[11px] tabular-nums">
            {collectedCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setUncollectedOpen(true)}
          className={[
            "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-bold cursor-pointer transition-colors",
            uncollectedOrders.length > 0
              ? "border-gold/50 bg-gold/15 text-gold hover:bg-gold/25"
              : "border-line bg-surface text-muted hover:text-ink",
          ].join(" ")}
        >
          <span>Uncollected</span>
          <span className="rounded-full bg-bg/70 px-2 py-0.5 text-[11px] tabular-nums">
            {uncollectedOrders.length}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleAutoPrint}
          aria-pressed={autoPrintOnReady}
          title="Automatically print bag tag when clicking Mark packed / ready"
          className={[
            "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold cursor-pointer transition-colors",
            autoPrintOnReady
              ? "border-gold/55 bg-gold/15 text-gold"
              : "border-line bg-surface text-muted hover:text-ink",
          ].join(" ")}
        >
          <RiPrinterLine className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{autoPrintOnReady ? "Auto-print on" : "Auto-print off"}</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {otherScreenActiveCount > 0 && (
          <motion.div
            key="staff-other-screens-banner"
            role="status"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ type: "spring", bounce: 0, duration: 0.22 }}
            className="mx-auto mt-3 flex w-fit items-center gap-3 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-medium text-ink"
          >
            <span>
              <strong className="text-gold">{otherScreenActiveCount}</strong>{" "}
              active {otherScreenActiveCount === 1 ? "order" : "orders"} on other screens
            </span>
            <button
              type="button"
              onClick={() => setScreenFilter("all")}
              className="font-bold text-gold underline-offset-2 hover:underline cursor-pointer"
            >
              Show all
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <LayoutGroup>
        <main className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-3">
          <section>
            <h2 className="mb-3 font-display text-lg font-bold">
              NEW / ACCEPT{" "}
              <span className="ml-2 text-muted">{newOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {loading ? (
                renderColumnSkeleton()
              ) : newOrders.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-4 text-sm text-muted">
                  <RiCheckDoubleLine className="size-4 shrink-0 text-ok" aria-hidden="true" />
                  <span>You&apos;re all caught up — new paid orders appear here.</span>
                </div>
              ) : (
                <AnimatePresence mode="popLayout">
                  {newOrders.map(renderOrderCard)}
                </AnimatePresence>
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-3 font-display text-lg font-bold">
              PREPARING{" "}
              <span className="ml-2 text-muted">{preparingOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {loading ? (
                renderColumnSkeleton()
              ) : preparingOrders.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-4 text-sm text-muted">
                  <RiRestaurantLine className="size-4 shrink-0 text-muted" aria-hidden="true" />
                  <span>Kitchen clear — accept a new order to start prep.</span>
                </div>
              ) : (
                <AnimatePresence mode="popLayout">
                  {preparingOrders.map(renderOrderCard)}
                </AnimatePresence>
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-3 font-display text-lg font-bold">
              PACKED / READY{" "}
              <span className="ml-2 text-muted">{readyOrders.length}</span>
            </h2>
            <div className="space-y-3">
              {loading ? (
                renderColumnSkeleton()
              ) : readyOrders.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-4 text-sm text-muted">
                  <RiShoppingBag3Line className="size-4 shrink-0 text-muted" aria-hidden="true" />
                  <span>Shelf is clear — ready orders wait here for pickup.</span>
                </div>
              ) : (
                <AnimatePresence mode="popLayout">
                  {readyOrders.map(renderOrderCard)}
                </AnimatePresence>
              )}
            </div>
          </section>
        </main>
      </LayoutGroup>

      <Dialog.Root open={collectedOpen} onOpenChange={setCollectedOpen}>
        <AnimatePresence>
          {collectedOpen && (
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
                    transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                    className="glass-chrome pointer-events-auto flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[24px] rounded-b-none border border-white/15 p-5 shadow-2xl outline-none sm:max-h-[82vh] sm:rounded-[22px]"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-line/70 pb-3">
                      <div>
                        <Dialog.Title className="font-display text-2xl font-bold text-ink">
                          Collected today ({collectedCount})
                        </Dialog.Title>
                        <p className="mt-0.5 text-xs text-muted">
                          Orders handed over today. Search by token, phone, seat, or name.
                        </p>
                      </div>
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

                    <div className="mt-3">
                      <SearchField
                        aria-label="Search collected orders by token, phone, seat, or name"
                        placeholder="Search token, phone, seat, or name"
                        shape="rounded"
                        value={collectedQuery}
                        onChange={setCollectedQuery}
                      />
                    </div>

                    <div className="relative mt-4 min-h-0 flex-1 overflow-hidden">
                      <ScrollFade
                        progress={collectedFade.progress}
                        surfaceClassName="from-surface"
                      />
                      <div
                        onScroll={collectedFade.onScroll}
                        className="max-h-[55vh] space-y-3 overflow-y-auto pr-1"
                      >
                        {visibleCollectedOrders.length === 0 ? (
                          <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
                            {collectedQuery.trim()
                              ? "No collected orders match your search."
                              : "No orders collected today yet."}
                          </p>
                        ) : (
                          visibleCollectedOrders.map((order) => {
                            const stampMs = Date.parse(
                              order.updatedAt || order.createdAt
                            );
                            const timeLabel = Number.isFinite(stampMs)
                              ? collectedTimeFmt.format(new Date(stampMs))
                              : "";
                            return (
                              <article
                                key={order.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                              >
                                <div className="min-w-[180px] flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-display text-2xl font-bold text-ok">
                                      {order.token}
                                    </span>
                                    <span className="rounded-full bg-surface-elevated px-2.5 py-0.5 text-xs font-semibold text-ink">
                                      Screen {order.screenNumber} · Seat{" "}
                                      {order.seatNumber}
                                    </span>
                                    {timeLabel && (
                                      <span className="text-xs text-muted tabular-nums">
                                        {timeLabel}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 text-xs font-semibold text-ink">
                                    {order.customerName} ·{" "}
                                    {formatRupees(order.totalPaise)}
                                  </p>
                                  <p className="mt-0.5 text-xs text-muted">
                                    {order.items
                                      .map((i) => `${i.quantity}× ${i.name}`)
                                      .join(" · ")}
                                  </p>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-ok/35 bg-ok/10 px-3 text-xs font-bold text-ok">
                                    <RiCheckDoubleLine
                                      className="h-3.5 w-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    Collected
                                  </span>
                                </div>
                              </article>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      <Dialog.Root open={uncollectedOpen} onOpenChange={setUncollectedOpen}>
        <AnimatePresence>
          {uncollectedOpen && (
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
                    transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                    className="glass-chrome pointer-events-auto flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[24px] rounded-b-none border border-white/15 p-5 shadow-2xl outline-none sm:max-h-[82vh] sm:rounded-[22px]"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-line/70 pb-3">
                      <div>
                        <Dialog.Title className="font-display text-2xl font-bold text-ink">
                          Uncollected orders ({uncollectedOrders.length})
                        </Dialog.Title>
                        <p className="mt-0.5 text-xs text-muted">
                          Orders whose interval has ended. Mark{" "}
                          <strong>Handed over</strong> if collected late, or{" "}
                          <strong>Request refund</strong> for admin approval.
                        </p>
                      </div>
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

                    <div className="relative mt-4 min-h-0 flex-1 overflow-hidden">
                      <ScrollFade
                        progress={uncollectedFade.progress}
                        surfaceClassName="from-surface"
                      />
                      <div
                        onScroll={uncollectedFade.onScroll}
                        className="max-h-[60vh] space-y-3 overflow-y-auto pr-1"
                      >
                      {uncollectedOrders.length === 0 ? (
                        <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
                          No uncollected orders right now.
                        </p>
                      ) : (
                        uncollectedOrders.map((order) => (
                          <article
                            key={order.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                          >
                            <div className="min-w-[180px] flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-display text-2xl font-bold text-gold">
                                  {order.token}
                                </span>
                                <span className="rounded-full bg-surface-elevated px-2.5 py-0.5 text-xs font-semibold text-ink">
                                  Screen {order.screenNumber} · Seat{" "}
                                  {order.seatNumber}
                                </span>
                              </div>
                              <p className="mt-1 text-xs font-semibold text-ink">
                                {order.customerName} ·{" "}
                                {formatRupees(order.totalPaise)}
                              </p>
                              <p className="mt-0.5 text-xs text-muted">
                                {order.items
                                  .map((i) => `${i.quantity}× ${i.name}`)
                                  .join(" · ")}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  hapticTap();
                                  setConfirmHandoverOrder(order);
                                }}
                                className="min-h-[44px] rounded-lg bg-ok px-3.5 text-xs font-bold text-bg transition-transform active:scale-[0.97] cursor-pointer"
                              >
                                Handed over
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(order.refundRequested)}
                                onClick={() => handleRequestRefund(order.id)}
                                className={[
                                  "min-h-[44px] rounded-lg border px-3.5 text-xs font-semibold transition-transform",
                                  order.refundRequested
                                    ? "border-gold/40 bg-gold/10 text-gold cursor-default"
                                    : "border-danger/50 text-danger hover:bg-danger/10 active:scale-[0.97] cursor-pointer",
                                ].join(" ")}
                              >
                                {order.refundRequested
                                  ? "Refund requested ✓"
                                  : "Request refund"}
                              </button>
                            </div>
                          </article>
                        ))
                      )}
                      </div>
                    </div>
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      {/* Handover Verification Dialog */}
      <Dialog.Root
        open={Boolean(confirmHandoverOrder)}
        onOpenChange={(open) => {
          if (!open && !handoverSubmitting) setConfirmHandoverOrder(null);
        }}
      >
        <AnimatePresence>
          {confirmHandoverOrder && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[60] bg-bg/85 backdrop-blur-sm"
                />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 pointer-events-none">
                <Dialog.Content asChild>
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.95, y: 12 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.95, y: 12 }
                    }
                    transition={{ type: "spring", bounce: 0, duration: 0.26 }}
                    className="glass-chrome pointer-events-auto flex max-h-[85dvh] w-full max-w-md flex-col rounded-[24px] border border-white/15 p-5 shadow-2xl outline-none"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex min-h-[44px] items-center rounded-xl bg-ok/15 px-3.5 font-display text-2xl font-bold text-ok tabular-nums">
                          {confirmHandoverOrder.token}
                        </span>
                        <div>
                          <Dialog.Title className="font-display text-xl font-bold tracking-wide text-ink">
                            CONFIRM HANDOVER
                          </Dialog.Title>
                          <p className="text-xs font-medium text-muted">
                            Screen {confirmHandoverOrder.screenNumber} · Seat{" "}
                            <strong className="text-ink">
                              {confirmHandoverOrder.seatNumber}
                            </strong>
                          </p>
                        </div>
                      </div>
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          disabled={handoverSubmitting}
                          aria-label="Close confirmation"
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition-transform active:scale-[0.95] cursor-pointer disabled:opacity-40"
                        >
                          ×
                        </button>
                      </Dialog.Close>
                    </div>

                    <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-2xl border border-line/80 bg-bg/65 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Customer
                      </p>
                      <p className="mt-0.5 text-base font-bold text-ink">
                        {confirmHandoverOrder.customerName}
                      </p>

                      <div className="mt-3 space-y-2 border-t border-line/70 pt-3 text-sm">
                        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted">
                          <span>Verify items in bag</span>
                          <span className="tabular-nums text-ink">
                            {confirmHandoverOrder.items.reduce(
                              (sum, i) => sum + i.quantity,
                              0
                            )}{" "}
                            {confirmHandoverOrder.items.reduce(
                              (sum, i) => sum + i.quantity,
                              0
                            ) === 1
                              ? "item"
                              : "items"}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {confirmHandoverOrder.items.map((item, idx) => (
                            <div
                              key={`${item.itemId}-${idx}`}
                              className="flex items-center gap-2 text-sm"
                            >
                              <span
                                className={[
                                  "inline-flex min-w-[2rem] shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 text-xs tabular-nums",
                                  item.quantity >= 2
                                    ? "bg-gold/15 font-bold text-gold"
                                    : "bg-surface-elevated font-semibold text-ink",
                                ].join(" ")}
                              >
                                {item.quantity}×
                              </span>
                              <span className="min-w-0 flex-1 font-medium text-ink">
                                {item.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          disabled={handoverSubmitting}
                          className="min-h-[48px] rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </Dialog.Close>
                      <motion.button
                        type="button"
                        disabled={handoverSubmitting}
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: 0.97 }
                        }
                        onClick={async () => {
                          if (!confirmHandoverOrder || handoverSubmitting) return;
                          setHandoverSubmitting(true);
                          const targetId = confirmHandoverOrder.id;
                          const targetToken = confirmHandoverOrder.token;
                          try {
                            const ok = await handleStatusChange(
                              targetId,
                              "collected"
                            );
                            if (ok) {
                              hapticSuccess();
                              toast.success(`Order ${targetToken} handed over`);
                              setConfirmHandoverOrder(null);
                            } else {
                              toast.error("Could not confirm handover. Retry.");
                            }
                          } finally {
                            setHandoverSubmitting(false);
                          }
                        }}
                        className="min-h-[48px] rounded-xl bg-ok px-4 text-sm font-bold text-bg shadow-[0_6px_18px_-4px_color-mix(in_srgb,var(--color-ok)_50%,transparent)] cursor-pointer disabled:opacity-50"
                      >
                        {handoverSubmitting ? "Confirming..." : "Confirm Handover ✓"}
                      </motion.button>
                    </div>
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      <Dialog.Root
        open={Boolean(editContactOrder)}
        onOpenChange={(open) => {
          if (!open && !savingContact) setEditContactOrder(null);
        }}
      >
        <AnimatePresence>
          {editContactOrder && (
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
                    onSubmit={handleSaveContact}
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
                    className="glass-chrome pointer-events-auto w-full max-w-sm space-y-3 rounded-t-[24px] rounded-b-none border border-white/15 p-5 shadow-2xl outline-none sm:rounded-[22px]"
                  >
                    <Dialog.Title className="font-display text-xl font-bold text-ink">
                      Edit details · {editContactOrder.token}
                    </Dialog.Title>
                    <label className="block text-xs font-semibold text-muted">
                      Seat number
                      <input
                        required
                        value={editSeat}
                        onChange={(e) => setEditSeat(e.target.value)}
                        className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm uppercase text-ink outline-none focus:border-gold"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-muted">
                      Phone number
                      <input
                        required
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-gold"
                      />
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          disabled={savingContact}
                          className="min-h-[44px] rounded-full border border-line px-4 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                      </Dialog.Close>
                      <button
                        type="submit"
                        disabled={savingContact}
                        className="min-h-[44px] rounded-full bg-gold px-5 text-xs font-bold text-bg disabled:opacity-60 cursor-pointer"
                      >
                        {savingContact ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </motion.form>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      {/* Hidden 80mm thermal bill print root */}
      <div className="thermal-bill-print-root hidden print:block">
        {printOrder && theatreSettings && (
          <PrintableBill order={printOrder} settings={theatreSettings} />
        )}
      </div>
    </div>
  );
}

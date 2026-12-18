"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  RiAlertFill,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiPauseCircleFill,
  RiRefund2Fill,
  RiShoppingBasket2Fill,
  RiTimeLine,
} from "@remixicon/react";
import { formatRupees, type MenuItem, type Order } from "@/lib/types";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";

export interface DashboardStatusStripProps {
  orderingPaused: boolean;
  refundAlerts: Order[];
  soldOutItems: MenuItem[];
  delayedOrders: Order[];
  uncollectedReadyOrders: Order[];
  loading?: boolean;
  onFocusToken?: (token: string) => void;
}

interface StripRow {
  id: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  severity: "critical" | "warning";
  href?: string;
  onClick?: () => void;
  icon: "paused" | "refunds" | "soldout" | "delayed" | "uncollected";
}

function renderRowIcon(icon: StripRow["icon"], severity: StripRow["severity"]) {
  const tone =
    severity === "critical"
      ? "bg-danger/20 text-danger"
      : "bg-gold/20 text-gold";

  const Icon =
    icon === "paused"
      ? RiPauseCircleFill
      : icon === "refunds"
      ? RiRefund2Fill
      : icon === "soldout"
      ? RiAlertFill
      : icon === "delayed"
      ? RiTimeLine
      : RiShoppingBasket2Fill;

  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tone}`}>
      <Icon className="size-4" aria-hidden="true" />
    </span>
  );
}

export function DashboardStatusStrip({
  orderingPaused,
  refundAlerts,
  soldOutItems,
  delayedOrders,
  uncollectedReadyOrders,
  loading = false,
  onFocusToken,
}: DashboardStatusStripProps) {
  const prefersReducedMotion = useReducedMotion();
  const [expanded, setExpanded] = React.useState(false);
  const fade = useScrollFade();
  const initializedRef = React.useRef(false);
  const prevUrgentSigRef = React.useRef("");

  const rows = React.useMemo<StripRow[]>(() => {
    const list: StripRow[] = [];

    if (orderingPaused) {
      list.push({
        id: "paused",
        title: "All ordering paused",
        subtitle: "Emergency pause is active on all screens",
        actionLabel: "Resume ›",
        severity: "critical",
        href: "/admin/settings",
        icon: "paused",
      });
    }

    if (refundAlerts.length > 0) {
      const totalPaise = refundAlerts.reduce((s, o) => s + o.totalPaise, 0);
      const tokens = refundAlerts
        .slice(0, 3)
        .map((o) => o.token)
        .join(", ");
      list.push({
        id: "refunds",
        title:
          refundAlerts.length === 1
            ? `1 refund request · ${refundAlerts[0].token}`
            : `${refundAlerts.length} refund requests`,
        subtitle:
          refundAlerts.length === 1
            ? `${refundAlerts[0].customerName} · Screen ${refundAlerts[0].screenNumber}`
            : `${tokens}${refundAlerts.length > 3 ? ` +${refundAlerts.length - 3} more` : ""} · Awaiting approval`,
        actionLabel: `${formatRupees(totalPaise)} ›`,
        severity: "critical",
        href: "/admin/uncollected",
        icon: "refunds",
      });
    }

    if (soldOutItems.length > 0) {
      const names = soldOutItems
        .slice(0, 2)
        .map((i) => i.name)
        .join(", ");
      list.push({
        id: "soldout",
        title:
          soldOutItems.length === 1
            ? `${soldOutItems[0].name} is sold out`
            : `${soldOutItems.length} items sold out`,
        subtitle:
          soldOutItems.length === 1
            ? "Unavailable to guests · Tap to restock"
            : `${names}${soldOutItems.length > 2 ? ` +${soldOutItems.length - 2} more` : ""}`,
        actionLabel: "Restock ›",
        severity: "critical",
        href: "/admin/menu",
        icon: "soldout",
      });
    }

    if (delayedOrders.length > 0) {
      const firstToken = delayedOrders[0].token;
      const tokens = delayedOrders
        .slice(0, 3)
        .map((o) => o.token)
        .join(", ");
      list.push({
        id: "delayed",
        title:
          delayedOrders.length === 1
            ? `1 order delayed (15m+) · ${firstToken}`
            : `${delayedOrders.length} orders delayed (15m+)`,
        subtitle: `${tokens}${delayedOrders.length > 3 ? ` +${delayedOrders.length - 3} more` : ""} · Tap to locate in table`,
        actionLabel: "Locate ›",
        severity: "warning",
        onClick: onFocusToken
          ? () => {
              setExpanded(false);
              onFocusToken(firstToken);
            }
          : undefined,
        icon: "delayed",
      });
    }

    if (uncollectedReadyOrders.length > 0) {
      const firstToken = uncollectedReadyOrders[0].token;
      const tokens = uncollectedReadyOrders
        .slice(0, 3)
        .map((o) => o.token)
        .join(", ");
      list.push({
        id: "uncollected",
        title:
          uncollectedReadyOrders.length === 1
            ? `1 order waiting at pickup · ${firstToken}`
            : `${uncollectedReadyOrders.length} orders waiting at pickup`,
        subtitle: `${tokens}${uncollectedReadyOrders.length > 3 ? ` +${uncollectedReadyOrders.length - 3} more` : ""} · Ready 15m+`,
        actionLabel: "Locate ›",
        severity: "warning",
        onClick: onFocusToken
          ? () => {
              setExpanded(false);
              onFocusToken(firstToken);
            }
          : undefined,
        icon: "uncollected",
      });
    }

    return list;
  }, [
    orderingPaused,
    refundAlerts,
    soldOutItems,
    delayedOrders,
    uncollectedReadyOrders,
    onFocusToken,
  ]);

  const urgentSig = `${orderingPaused ? 1 : 0}:${refundAlerts.map((o) => o.id).join(",")}:${soldOutItems.map((i) => i.id).join(",")}`;

  React.useEffect(() => {
    if (loading) return;
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevUrgentSigRef.current = urgentSig;
      return;
    }
    if (urgentSig !== prevUrgentSigRef.current) {
      const prevHasMore = prevUrgentSigRef.current;
      prevUrgentSigRef.current = urgentSig;
      if (
        urgentSig !== "0::" &&
        urgentSig.length > prevHasMore.length
      ) {
        setExpanded(true);
      }
    }
  }, [loading, urgentSig]);

  if (rows.length === 0) {
    return null;
  }

  const hasCritical = rows.some((r) => r.severity === "critical");
  const transition = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, bounce: 0, duration: 0.26 };

  return (
    <div className="w-full">
      <AnimatePresence mode="wait" initial={false}>
        {!expanded ? (
          <motion.button
            key="collapsed"
            type="button"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={transition}
            onClick={() => setExpanded(true)}
            aria-expanded={false}
            className={[
              "glass-chrome flex min-h-[48px] w-full cursor-pointer flex-wrap items-center justify-between gap-2.5 rounded-full border px-4 py-2 text-left transition-colors",
              hasCritical
                ? "border-danger/35 hover:border-danger/55"
                : "border-gold/30 hover:border-gold/50",
            ].join(" ")}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className={[
                  "size-2 shrink-0 rounded-full",
                  hasCritical ? "animate-pulse bg-danger" : "bg-gold",
                ].join(" ")}
              />
              {orderingPaused && (
                <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-xs font-bold text-danger">
                  Ordering paused
                </span>
              )}
              {refundAlerts.length > 0 && (
                <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-xs font-bold text-danger">
                  {refundAlerts.length}{" "}
                  {refundAlerts.length === 1 ? "Refund" : "Refunds"}
                </span>
              )}
              {soldOutItems.length > 0 && (
                <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-xs font-bold text-danger">
                  {soldOutItems.length} Sold out
                </span>
              )}
              {delayedOrders.length > 0 && (
                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold">
                  {delayedOrders.length} Delayed
                </span>
              )}
              {uncollectedReadyOrders.length > 0 && (
                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold">
                  {uncollectedReadyOrders.length} At pickup
                </span>
              )}
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-ink">
              <span>Review</span>
              <RiArrowDownSLine className="size-3.5" aria-hidden="true" />
            </span>
          </motion.button>
        ) : (
          <motion.div
            key="expanded"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, scale: 0.985, y: -6 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, scale: 0.985, y: -6 }
            }
            transition={transition}
            className="glass-chrome overflow-hidden rounded-3xl border border-white/10 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={[
                    "size-2 rounded-full",
                    hasCritical ? "bg-danger" : "bg-gold",
                  ].join(" ")}
                />
                <h2 className="font-display text-base font-bold tracking-tight text-ink">
                  Action required
                </h2>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-muted tabular-nums">
                  {rows.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-expanded={true}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-3 text-xs font-semibold text-ink transition-colors hover:bg-white/10"
              >
                <span>Collapse</span>
                <RiArrowUpSLine className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative min-h-0 overflow-hidden">
              <ScrollFade
                progress={fade.progress}
                surfaceClassName="from-surface"
              />
              <div
                onScroll={fade.onScroll}
                className="max-h-[280px] divide-y divide-white/[0.06] overflow-y-auto"
              >
                {rows.map((row) => {
                  const content = (
                    <>
                      {renderRowIcon(row.icon, row.severity)}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {row.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {row.subtitle}
                        </p>
                      </div>
                      <span
                        className={[
                          "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
                          row.severity === "critical"
                            ? "bg-danger/15 text-danger"
                            : "bg-gold/15 text-gold",
                        ].join(" ")}
                      >
                        {row.actionLabel}
                      </span>
                    </>
                  );

                  if (row.href) {
                    return (
                      <Link
                        key={row.id}
                        href={row.href}
                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.04]"
                      >
                        {content}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={row.onClick}
                      className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      {content}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

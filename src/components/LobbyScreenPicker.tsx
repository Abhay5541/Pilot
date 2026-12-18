"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { RiMovie2Line, RiSearchLine, RiTimeLine } from "@remixicon/react";
import type { ScreenInfo } from "@/lib/types";

export interface LobbyScreenPickerProps {
  theatreSlug: string;
  screens: ScreenInfo[];
  pauseAllOrdering: boolean;
}

export function LobbyScreenPicker({
  theatreSlug,
  screens,
  pauseAllOrdering,
}: LobbyScreenPickerProps) {
  const prefersReducedMotion = useReducedMotion();
  const openScreens = pauseAllOrdering
    ? []
    : screens.filter((s) => s.orderingOpen);

  const spring = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, bounce: 0, duration: 0.32 };

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      className="mt-7 space-y-3"
    >
      {openScreens.length > 0 ? (
        <div className="rounded-[20px] border border-line border-t-white/15 bg-surface/90 p-3.5 backdrop-blur-md shadow-[0_18px_40px_-16px_rgba(0,0,0,0.85)]">
          <div className="flex items-center justify-between gap-2 px-1 pb-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[1.4px] text-gold">
              <span
                className="h-1.5 w-1.5 rounded-full bg-gold shadow-[0_0_8px_#C8FF00]"
                aria-hidden="true"
              />
              Select your screen to order
            </span>
            <span className="text-[11px] font-medium text-muted">
              {openScreens.length} {openScreens.length === 1 ? "screen" : "screens"} open
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {openScreens.map((scr) => {
              const href = `/t/${encodeURIComponent(theatreSlug)}/s/${scr.screenNumber}`;
              return (
                <Link
                  key={scr.screenNumber}
                  href={href}
                  className="group flex min-h-[60px] items-center justify-between gap-3 rounded-[14px] border border-line border-t-white/12 bg-bg/80 px-3.5 py-2.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)] transition-all duration-150 hover:border-gold/60 hover:bg-surface-elevated active:scale-[0.98]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-gold">
                        <RiMovie2Line className="size-3.5 shrink-0" aria-hidden="true" />
                        Screen {scr.screenNumber}
                      </span>
                      {scr.showTime && (
                        <span className="truncate text-[11px] text-muted">
                          · {scr.showTime}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-display text-base font-bold tracking-tight text-ink">
                      {scr.movieName}
                    </p>
                  </div>

                  <span className="inline-flex min-h-[34px] shrink-0 items-center rounded-full bg-gold px-3 text-xs font-bold text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-150 group-hover:translate-x-0.5">
                    Order ›
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-line border-t-white/15 bg-surface/90 p-4 backdrop-blur-md shadow-[0_18px_40px_-16px_rgba(0,0,0,0.85)]">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface-elevated text-muted">
              <RiTimeLine className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">
                {pauseAllOrdering ? "Ordering is paused" : "All screens currently closed"}
              </p>
              <p className="text-xs text-muted">
                Snack ordering opens automatically before showtime.
              </p>
            </div>
          </div>
          <Link
            href="/closed"
            className="inline-flex min-h-[44px] items-center rounded-[12px] border border-line bg-bg/70 px-4 text-xs font-semibold text-ink transition-colors hover:border-gold/50 active:scale-[0.98]"
          >
            View schedule ›
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/find"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border border-line border-t-white/14 bg-surface px-5 text-sm font-semibold text-ink shadow-[0_8px_20px_-12px_rgba(0,0,0,0.75)] transition-colors duration-150 hover:border-gold/50 hover:bg-surface-elevated active:scale-[0.98]"
        >
          <RiSearchLine className="size-4 text-gold" aria-hidden="true" />
          <span>Find my order</span>
        </Link>
      </div>
    </motion.div>
  );
}

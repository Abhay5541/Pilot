"use client";

import * as React from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "motion/react";
import {
  RiCloseLine,
  RiMovie2Line,
  RiSearchLine,
  RiTimeLine,
} from "@remixicon/react";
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
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const openScreens = React.useMemo(
    () => (pauseAllOrdering ? [] : screens.filter((s) => s.orderingOpen)),
    [pauseAllOrdering, screens]
  );

  const sheetSpring = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, bounce: 0, duration: 0.34 };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 420) {
      setSheetOpen(false);
    }
  };

  const singleScreenHref =
    openScreens.length === 1
      ? `/t/${encodeURIComponent(theatreSlug)}/s/${openScreens[0].screenNumber}`
      : "/closed";

  return (
    <>
      <div className="mt-7 flex flex-wrap gap-3">
        {openScreens.length >= 2 ? (
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-[14px] bg-gold px-6 text-base font-bold text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-6px_color-mix(in_srgb,var(--color-gold)_55%,transparent)] transition-transform duration-150 hover:brightness-105 active:scale-[0.97]"
          >
            <span>Order now ›</span>
          </button>
        ) : (
          <Link
            href={singleScreenHref}
            className="inline-flex min-h-[52px] items-center justify-center rounded-[14px] bg-gold px-6 text-base font-bold text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-6px_color-mix(in_srgb,var(--color-gold)_55%,transparent)] transition-transform duration-150 hover:brightness-105 active:scale-[0.97]"
          >
            <span>Order now ›</span>
          </Link>
        )}

        <Link
          href="/find"
          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[14px] border border-line border-t-white/14 bg-surface px-6 text-base font-semibold text-ink shadow-[0_8px_20px_-12px_rgba(0,0,0,0.75)] transition-colors duration-150 hover:border-gold/50 hover:bg-surface-elevated active:scale-[0.97]"
        >
          <RiSearchLine className="size-4 text-gold" aria-hidden="true" />
          <span>Find my order</span>
        </Link>
      </div>

      {/* Apple-style Screen Picker Sheet (only when 2+ screens are open) */}
      <Dialog.Root open={sheetOpen} onOpenChange={setSheetOpen}>
        <AnimatePresence>
          {sheetOpen && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-50 bg-bg/75 backdrop-blur-sm"
                />
              </Dialog.Overlay>

              <Dialog.Content asChild>
                <div className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-lg sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:px-4">
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 36, scale: 0.98 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 28, scale: 0.98 }
                    }
                    transition={sheetSpring}
                    drag={prefersReducedMotion ? false : "y"}
                    dragConstraints={{ top: 0, bottom: 0 }}
                    dragElastic={{ top: 0.05, bottom: 0.45 }}
                    onDragEnd={handleDragEnd}
                    className="rounded-t-[26px] border border-line border-t-white/15 bg-surface/95 p-5 pb-7 backdrop-blur-xl shadow-[0_-18px_50px_-12px_rgba(0,0,0,0.9)] sm:rounded-[26px] sm:pb-5"
                  >
                    {/* Drag grabber (mobile) */}
                    <div
                      aria-hidden="true"
                      className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20 sm:hidden"
                    />

                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Dialog.Title className="font-display text-2xl font-bold tracking-tight text-ink">
                          Select your screen
                        </Dialog.Title>
                        <Dialog.Description className="mt-0.5 text-xs text-muted">
                          Choose your auditorium to view snacks and order.
                        </Dialog.Description>
                      </div>

                      <Dialog.Close asChild>
                        <button
                          type="button"
                          aria-label="Close screen selector"
                          className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface-elevated text-muted transition-colors hover:text-ink active:scale-[0.95]"
                        >
                          <RiCloseLine className="size-5" aria-hidden="true" />
                        </button>
                      </Dialog.Close>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {openScreens.map((scr) => {
                        const href = `/t/${encodeURIComponent(theatreSlug)}/s/${scr.screenNumber}`;
                        return (
                          <Link
                            key={scr.screenNumber}
                            href={href}
                            onClick={() => setSheetOpen(false)}
                            className="group flex min-h-[64px] items-center justify-between gap-3 rounded-[16px] border border-line border-t-white/12 bg-bg/85 px-4 py-3 shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)] transition-all duration-150 hover:border-gold/60 hover:bg-surface-elevated active:scale-[0.98]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1 font-bold text-gold">
                                  <RiMovie2Line className="size-3.5 shrink-0" aria-hidden="true" />
                                  Screen {scr.screenNumber}
                                </span>
                                {scr.showTime && (
                                  <span className="inline-flex items-center gap-1 text-muted">
                                    <RiTimeLine className="size-3 shrink-0" aria-hidden="true" />
                                    {scr.showTime}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate font-display text-lg font-bold tracking-tight text-ink">
                                {scr.movieName}
                              </p>
                            </div>

                            <span className="inline-flex min-h-[36px] shrink-0 items-center rounded-full bg-gold px-3.5 text-xs font-bold text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-150 group-hover:translate-x-0.5">
                              Order ›
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </>
  );
}

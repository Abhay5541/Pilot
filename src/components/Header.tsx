"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiMoonClearFill, RiMoonClearLine } from "@remixicon/react";
import { useTheatreName } from "./CartContext";
import { BrandLogo, PRODUCT_NAME } from "./BrandMark";

const DIM_STORAGE_KEY = "cuepop_dim_mode_v1";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  backHref?: string;
  brandIcon?: boolean;
  rightSlot?: React.ReactNode;
  maxWidthClass?: string;
}

export function Header({
  title,
  subtitle,
  showBack = false,
  backHref,
  brandIcon = false,
  rightSlot,
  maxWidthClass = "max-w-5xl",
}: HeaderProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const liveTheatreName = useTheatreName();
  const displayTitle =
    brandIcon && title === "GRAND CINEMA" ? liveTheatreName : title;
  const [dimMode, setDimMode] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DIM_STORAGE_KEY) === "1";
      setDimMode(saved);
      document.documentElement.toggleAttribute("data-dim", saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleDimMode = () => {
    setDimMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DIM_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      document.documentElement.toggleAttribute("data-dim", next);
      return next;
    });
  };

  const handleBack = () => {
    if (backHref) {
      router.push(backHref);
    } else {
      router.back();
    }
  };

  return (
    <header className="w-full px-4 pt-3">
      <div
        className={`glass-chrome mx-auto flex w-full ${maxWidthClass} items-center gap-3 rounded-3xl border border-white/10 p-3`}
      >
        {showBack && (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="w-11 h-11 shrink-0 rounded-full bg-surface border border-line text-ink text-[22px] inline-flex items-center justify-center transition-transform duration-150 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            ‹
          </button>
        )}

        {brandIcon && !showBack && (
          <Link
            href="/"
            aria-label="Go to home"
            className="shrink-0 rounded-xl transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <BrandLogo />
          </Link>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg font-bold tracking-[-0.015em] leading-[1.12] text-ink line-clamp-2 sm:text-xl">
            {displayTitle}
          </h1>
          <p className="truncate text-[12px] text-muted">
            <span className="font-semibold text-gold/90">{PRODUCT_NAME}</span>
            {subtitle ? ` · ${subtitle}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
            onClick={toggleDimMode}
            aria-pressed={dimMode}
            aria-label={dimMode ? "Turn off in-hall dim mode" : "Turn on in-hall dim mode"}
            title={dimMode ? "Dim mode on (cinema hall)" : "Dim mode (for dark hall)"}
            className={[
              "inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
              dimMode
                ? "border-gold/50 bg-gold/15 text-gold"
                : "border-line bg-surface text-muted hover:text-ink",
            ].join(" ")}
          >
            <AnimatePresence mode="wait" initial={false}>
              {dimMode ? (
                <motion.span
                  key="dim-on"
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.14 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <RiMoonClearFill className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Dim on</span>
                </motion.span>
              ) : (
                <motion.span
                  key="dim-off"
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.14 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <RiMoonClearLine className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Dim</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          {rightSlot && <div className="shrink-0">{rightSlot}</div>}
        </div>
      </div>
    </header>
  );
}

"use client";

import * as React from "react";
import { RiCheckLine } from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export interface HoldConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  label: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  holdMs?: number;
  variant?: "danger" | "primary";
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
  "aria-label"?: string;
}

/**
 * Tactile hold-to-confirm button for high-risk irreversible actions
 * (e.g., issuing refunds or emergency-pausing all ordering).
 */
export function HoldConfirmButton({
  onConfirm,
  label,
  holdingLabel = "Keep holding...",
  confirmedLabel = "Confirmed",
  holdMs = 900,
  variant = "danger",
  disabled = false,
  fullWidth = false,
  className = "",
  "aria-label": ariaLabel,
}: HoldConfirmButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const [holding, setHolding] = React.useState(false);
  const [confirmed, setConfirmed] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = React.useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      clearTimers();
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, [clearTimers]);

  const startHold = React.useCallback(() => {
    if (disabled || confirmed || holding) return;
    setHolding(true);
    clearTimers();
    timerRef.current = setTimeout(() => {
      setHolding(false);
      setConfirmed(true);
      void onConfirm();
      resetTimerRef.current = setTimeout(() => {
        setConfirmed(false);
      }, 1400);
    }, holdMs);
  }, [disabled, confirmed, holding, clearTimers, onConfirm, holdMs]);

  const cancelHold = React.useCallback(() => {
    if (!holding) return;
    clearTimers();
    setHolding(false);
  }, [holding, clearTimers]);

  const baseTone =
    variant === "danger"
      ? "border-danger/50 bg-danger/15 text-danger"
      : "border-gold/50 bg-gold/15 text-gold";
  const fillTone = variant === "danger" ? "bg-danger" : "bg-gold";
  const fillTextTone =
    holding || confirmed ? "text-bg" : variant === "danger" ? "text-danger" : "text-gold";

  return (
    <motion.button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel ?? `${label} (hold to confirm)`}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          cancelHold();
        }
      }}
      className={[
        "relative inline-flex min-h-[44px] touch-none select-none items-center justify-center overflow-hidden rounded-[12px] border px-4 text-sm font-bold transition-colors",
        "cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
        baseTone,
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* GPU-only progress fill */}
      <motion.span
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={{
          scaleX: confirmed ? 1 : holding ? 1 : 0,
        }}
        transition={
          confirmed
            ? { duration: 0.1 }
            : holding
              ? {
                  duration: prefersReducedMotion ? 0.05 : holdMs / 1000,
                  ease: "linear",
                }
              : { duration: 0.18, ease: "easeOut" }
        }
        className={`pointer-events-none absolute inset-0 origin-left ${fillTone}`}
      />

      <span
        className={`relative z-10 inline-flex items-center gap-1.5 transition-colors duration-150 ${fillTextTone}`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {confirmed ? (
            <motion.span
              key="confirmed"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="inline-flex items-center gap-1.5"
            >
              <RiCheckLine className="size-4" aria-hidden="true" />
              {confirmedLabel}
            </motion.span>
          ) : (
            <motion.span
              key={holding ? "holding" : "idle"}
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.6 }}
              transition={{ duration: 0.12 }}
            >
              {holding ? holdingLabel : label}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  );
}

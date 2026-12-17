"use client";

import * as React from "react";
import { RiCheckLine, RiLoader4Line } from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "default" | "compact";
export type ButtonActionState = "idle" | "loading" | "success";

export interface ButtonProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "onAnimationStart" | "onDrag" | "onDragEnd" | "onDragStart"
  > {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  actionState?: ButtonActionState;
  loadingLabel?: string;
  successLabel?: string;
  disabledReason?: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gold text-bg font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_22px_-8px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] hover:brightness-105 disabled:opacity-50",
  secondary:
    "bg-surface text-ink border border-line border-t-white/14 font-semibold shadow-[0_8px_20px_-12px_rgba(0,0,0,0.75)] hover:bg-surface-elevated disabled:opacity-50",
  danger:
    "bg-danger text-bg font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] hover:brightness-105 disabled:opacity-50",
  ghost:
    "bg-transparent text-ink border border-line font-semibold hover:bg-surface disabled:opacity-50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: "min-h-[52px] px-5 text-base rounded-[14px]",
  compact: "min-h-[44px] px-4 text-sm rounded-[12px]",
};

export function Button({
  variant = "primary",
  size = "default",
  fullWidth = false,
  actionState = "idle",
  loadingLabel,
  successLabel = "Saved",
  disabledReason,
  className = "",
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const isBusy = actionState === "loading";
  const isSuccess = actionState === "success";
  const isDisabled = Boolean(disabled || isBusy);

  const content =
    isBusy ? (
      <motion.span
        key="loading"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        className="inline-flex items-center gap-2"
      >
        <RiLoader4Line className="size-4 animate-spin shrink-0" aria-hidden="true" />
        <span>{loadingLabel ?? children}</span>
      </motion.span>
    ) : isSuccess ? (
      <motion.span
        key="success"
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="inline-flex items-center gap-1.5"
      >
        <RiCheckLine className="size-4 shrink-0" aria-hidden="true" />
        <span>{successLabel}</span>
      </motion.span>
    ) : (
      <motion.span
        key="idle"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12 }}
        className="inline-flex items-center gap-2"
      >
        {disabled && disabledReason ? disabledReason : children}
      </motion.span>
    );

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      aria-busy={isBusy || undefined}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", bounce: 0, duration: 0.22 }}
      className={[
        "inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <AnimatePresence mode="wait" initial={false}>
        {content}
      </AnimatePresence>
    </motion.button>
  );
}

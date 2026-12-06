"use client";

import * as React from "react";
import { motion } from "motion/react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "default" | "compact";

export interface ButtonProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "onAnimationStart" | "onDrag" | "onDragEnd" | "onDragStart"
  > {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gold text-bg font-bold shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] hover:brightness-105 disabled:opacity-50",
  secondary:
    "bg-surface text-ink border border-line font-semibold hover:bg-surface-elevated disabled:opacity-50",
  danger:
    "bg-danger text-bg font-bold hover:brightness-105 disabled:opacity-50",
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
  className = "",
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.97 }}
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
      {children}
    </motion.button>
  );
}

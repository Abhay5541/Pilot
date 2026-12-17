import * as React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: "surface" | "elevated" | "gold" | "ok";
  padding?: "sm" | "md" | "lg";
}

const TONE_CLASSES: Record<NonNullable<CardProps["tone"]>, string> = {
  surface:
    "bg-surface border border-white/[0.07] border-t-white/15 text-ink shadow-[0_14px_34px_-14px_rgba(0,0,0,0.85)]",
  elevated:
    "bg-surface-elevated border border-white/[0.08] border-t-white/15 text-ink shadow-[0_16px_38px_-14px_rgba(0,0,0,0.88)]",
  gold: "bg-gold text-bg border border-transparent",
  ok: "bg-ok text-bg border border-transparent",
};

const PADDING_CLASSES: Record<NonNullable<CardProps["padding"]>, string> = {
  sm: "p-2.5",
  md: "p-3.5",
  lg: "p-5",
};

export function Card({
  tone = "surface",
  padding = "md",
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={[
        "rounded-[16px]",
        TONE_CLASSES[tone],
        PADDING_CLASSES[padding],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </div>
  );
}

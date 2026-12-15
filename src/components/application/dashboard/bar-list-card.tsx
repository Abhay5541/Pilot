"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cx } from "@/utils/cx";

export interface BarListItem {
  label: string;
  valueLabel: string;
  secondaryLabel?: string;
  value: number;
}

/**
 * Tremor-inspired proportional horizontal bar list for item/screen rankings.
 */
export function BarListCard({
  title,
  subtitle,
  items,
  emptyMessage = "Data will appear here once orders arrive.",
  className,
}: {
  title: string;
  subtitle?: string;
  items: BarListItem[];
  emptyMessage?: string;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <section
      className={cx(
        "flex min-w-0 flex-col gap-4 rounded-2xl border border-white/[0.07] bg-background-secondary-default p-4 sm:p-5",
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-text-primary">{title}</h2>
        {subtitle && (
          <span className="text-xs text-text-tertiary">{subtitle}</span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-white/[0.05] bg-bg/50 px-3.5 py-3 text-xs text-text-tertiary">
          {emptyMessage}
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item, idx) => {
            const ratio = Math.max(0.04, Math.min(1, item.value / maxVal));
            return (
              <div
                key={`${item.label}-${idx}`}
                className="relative overflow-hidden rounded-xl border border-white/[0.05] bg-bg/55 px-3.5 py-2.5"
              >
                <motion.div
                  aria-hidden="true"
                  initial={prefersReducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: ratio }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          type: "spring",
                          bounce: 0,
                          duration: 0.45,
                          delay: idx * 0.03,
                        }
                  }
                  className="pointer-events-none absolute inset-y-0 left-0 w-full origin-left bg-gold/12"
                />
                <div className="relative z-10 flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate font-semibold text-text-primary">
                    {item.label}
                  </span>
                  <span className="shrink-0 tabular-nums text-text-secondary">
                    {item.secondaryLabel ? `${item.secondaryLabel} · ` : ""}
                    <strong className="text-gold">{item.valueLabel}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

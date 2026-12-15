"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Horizontal spring shake wrapper triggered whenever `shakeKey` increments.
 * Animates transform only and respects `prefers-reduced-motion`.
 */
export function ShakeOnError({
  shakeKey,
  children,
  className = "",
}: {
  shakeKey: number;
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      key={shakeKey}
      initial={false}
      animate={
        shakeKey > 0 && !prefersReducedMotion
          ? { x: [0, -7, 7, -5, 5, -2, 2, 0] }
          : { x: 0 }
      }
      transition={{ duration: 0.36, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

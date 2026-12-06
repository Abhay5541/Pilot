"use client";

import * as React from "react";
import { motion } from "motion/react";

export function AnimatedStateIcon({
  kind,
}: {
  kind: "clock" | "ticket" | "error";
}) {
  if (kind === "clock") {
    return (
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold/15 text-gold">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <motion.circle
            cx="12"
            cy="12"
            r="9"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
          />
          <motion.path
            d="M12 7v5l3 2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.4, delay: 0.25, ease: "easeOut" }}
          />
        </svg>
      </div>
    );
  }

  if (kind === "error") {
    return (
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-danger/15 text-danger">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          aria-hidden="true"
        >
          <motion.path
            d="m7 7 10 10"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          />
          <motion.path
            d="m17 7-10 10"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.3, delay: 0.15, ease: "easeOut" }}
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold/15 text-gold">
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <motion.path
          d="M3 8a2 2 0 0 0 0 8v2h18v-2a2 2 0 0 1 0-8V6H3z"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
        <motion.path
          d="m9 9 6 6m0-6-6 6"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, delay: 0.3, ease: "easeOut" }}
        />
      </svg>
    </div>
  );
}

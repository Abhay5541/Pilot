"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatRupees } from "@/lib/types";

export function RollingRupees({ paise }: { paise: number }) {
  const formatted = formatRupees(paise);

  return (
    <span className="inline-flex overflow-hidden align-bottom tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={formatted}
          initial={{ y: "60%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-60%", opacity: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.24 }}
          className="inline-block"
        >
          {formatted}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

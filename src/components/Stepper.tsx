"use client";

import * as React from "react";
import { motion } from "motion/react";

export interface StepperProps {
  value: number;
  itemName: string;
  min?: number;
  max?: number;
  compact?: boolean;
  onDecrement: () => void;
  onIncrement: () => void;
}

export function Stepper({
  value,
  itemName,
  min = 0,
  max = 20,
  compact = false,
  onDecrement,
  onIncrement,
}: StepperProps) {
  const canDecrement = value > min;
  const canIncrement = value < max;

  if (compact) {
    return (
      <motion.div
        layout
        transition={{ type: "spring", bounce: 0.15, duration: 0.28 }}
        className="inline-flex h-11 items-center rounded-full bg-gold px-0.5 text-bg shadow-sm"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={onDecrement}
          disabled={!canDecrement}
          aria-label={`Decrease quantity of ${itemName}`}
          className="grid h-10 w-10 place-items-center rounded-full text-lg font-bold cursor-pointer disabled:opacity-40"
        >
          −
        </motion.button>
        <span
          className="min-w-[1.25rem] text-center text-sm font-bold tabular-nums"
          aria-live="polite"
        >
          {value}
        </span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={onIncrement}
          disabled={!canIncrement}
          aria-label={`Increase quantity of ${itemName}`}
          className="grid h-10 w-10 place-items-center rounded-full text-lg font-bold cursor-pointer disabled:opacity-40"
        >
          +
        </motion.button>
      </motion.div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5">
      <motion.button
        type="button"
        whileTap={canDecrement ? { scale: 0.9 } : undefined}
        onClick={onDecrement}
        disabled={!canDecrement}
        aria-label={`Decrease quantity of ${itemName}`}
        className="w-11 h-11 rounded-full border border-line bg-transparent text-ink text-xl font-semibold inline-flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        −
      </motion.button>
      <span
        className="min-w-[1.25rem] text-center font-bold text-base tabular-nums"
        aria-live="polite"
      >
        {value}
      </span>
      <motion.button
        type="button"
        whileTap={canIncrement ? { scale: 0.9 } : undefined}
        onClick={onIncrement}
        disabled={!canIncrement}
        aria-label={`Increase quantity of ${itemName}`}
        className="w-11 h-11 rounded-full bg-gold text-bg text-xl font-bold inline-flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        +
      </motion.button>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import {
  RiErrorWarningLine,
  RiHome4Line,
  RiRefreshLine,
} from "@remixicon/react";
import { motion, useReducedMotion } from "motion/react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();

  React.useEffect(() => {
    console.error("Unhandled app error:", error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-bg px-6 text-center text-ink">
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", bounce: 0, duration: 0.3 }}
        className="w-full rounded-[24px] border border-line bg-surface p-6 depth-card"
      >
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-danger/40 bg-danger/15 text-danger">
          <RiErrorWarningLine className="h-8 w-8" aria-hidden="true" />
        </div>

        <h1 className="font-display mt-5 text-2xl font-bold tracking-wide">
          SOMETHING WENT WRONG
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">
          We hit a temporary hiccup loading this screen. Your order and payment
          are safe—tap retry below.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <motion.button
            type="button"
            onClick={reset}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
            transition={{ type: "spring", bounce: 0, duration: 0.16 }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-gold px-4 text-sm font-bold text-bg cursor-pointer"
          >
            <RiRefreshLine className="h-4 w-4" aria-hidden="true" />
            <span>Try again</span>
          </motion.button>

          <Link
            href="/"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[14px] border border-line bg-surface-elevated px-4 text-sm font-semibold text-ink transition-colors hover:border-gold/50"
          >
            <RiHome4Line className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

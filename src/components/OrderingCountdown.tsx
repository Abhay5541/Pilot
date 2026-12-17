"use client";

import * as React from "react";
import { RiTimeLine } from "@remixicon/react";
import { motion, useReducedMotion } from "motion/react";

function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "00:00";
  if (seconds >= 3600) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function OrderingCountdown({
  closesAtMs,
  closesAtLabel,
  fallbackMinutes,
  screenLabel,
  variant = "banner",
}: {
  closesAtMs?: number;
  closesAtLabel?: string;
  fallbackMinutes: number;
  screenLabel?: string;
  variant?: "banner" | "pill";
}) {
  const prefersReducedMotion = useReducedMotion();
  const [secondsLeft, setSecondsLeft] = React.useState(
    Math.max(0, fallbackMinutes * 60)
  );

  React.useEffect(() => {
    const compute = () => {
      if (typeof closesAtMs === "number" && Number.isFinite(closesAtMs)) {
        return Math.max(0, Math.floor((closesAtMs - Date.now()) / 1000));
      }
      return Math.max(0, fallbackMinutes * 60);
    };
    setSecondsLeft(compute());
    const id = window.setInterval(() => {
      setSecondsLeft(compute());
    }, 1000);
    return () => window.clearInterval(id);
  }, [closesAtMs, fallbackMinutes]);

  const minsLeft = secondsLeft / 60;
  // Color shifts cleanly: Green (>10m) -> Amber/Gold (5-10m) -> Red (<=5m)
  const urgency: "calm" | "warning" | "urgent" =
    minsLeft <= 5 ? "urgent" : minsLeft <= 10 ? "warning" : "calm";

  const toneClasses =
    urgency === "urgent"
      ? "border-danger/60 bg-danger/15 text-danger"
      : urgency === "warning"
        ? "border-gold/55 bg-gold/12 text-gold"
        : "border-ok/35 bg-ok/10 text-ok";

  const pillToneClasses =
    urgency === "urgent"
      ? "border-danger/70 bg-bg/85 text-danger backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
      : urgency === "warning"
        ? "border-gold/65 bg-bg/85 text-gold backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
        : "border-ok/45 bg-bg/85 text-ok backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.65)]";

  const badgeClasses =
    urgency === "urgent"
      ? "bg-danger text-ink"
      : urgency === "warning"
        ? "bg-gold text-bg"
        : "bg-ok/20 text-ok border border-ok/35";

  const barClasses =
    urgency === "urgent"
      ? "bg-danger"
      : urgency === "warning"
        ? "bg-gold"
        : "bg-ok";

  const timeText = secondsLeft > 0 ? formatCountdown(secondsLeft) : "00:00";

  if (variant === "pill") {
    return (
      <span
        role="status"
        aria-live="off"
        className={[
          "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums transition-colors duration-300",
          pillToneClasses,
        ].join(" ")}
      >
        <span
          aria-hidden="true"
          className={[
            "h-1.5 w-1.5 rounded-full",
            barClasses,
            urgency === "urgent" && !prefersReducedMotion ? "animate-pulse" : "",
          ].join(" ")}
        />
        <span>
          {secondsLeft > 0
            ? closesAtLabel
              ? `${timeText} · closes ${closesAtLabel}`
              : `${timeText} left`
            : "Closing now"}
        </span>
      </span>
    );
  }

  // Smooth progress over the final 30 minutes so the bar visibly tracks urgency
  const progressRatio = Math.min(1, Math.max(0.05, secondsLeft / (30 * 60)));

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.28 }}
      className={[
        "relative overflow-hidden rounded-[16px] border px-3.5 py-2.5 transition-colors duration-300",
        toneClasses,
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-bg/45"
          >
            <RiTimeLine
              className={[
                "h-4 w-4",
                urgency === "urgent" && !prefersReducedMotion ? "animate-pulse" : "",
              ].join(" ")}
            />
          </span>
          <div className="min-w-0">
            {screenLabel && (
              <p className="text-xs font-semibold leading-snug text-ink">
                {screenLabel}
              </p>
            )}
            <p className="text-xs font-semibold leading-snug">
              {secondsLeft === 0
                ? "Closing now"
                : closesAtLabel
                  ? urgency === "urgent"
                    ? `Hurry · closes ${closesAtLabel}`
                    : `Closes at ${closesAtLabel}`
                  : "Ordering open"}
            </p>
          </div>
        </div>

        <span
          className={[
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wide tabular-nums transition-colors duration-300",
            badgeClasses,
          ].join(" ")}
        >
          <span
            aria-hidden="true"
            className={[
              "h-1.5 w-1.5 rounded-full bg-current",
              urgency === "urgent" && !prefersReducedMotion ? "animate-pulse" : "",
            ].join(" ")}
          />
          <span>{timeText}</span>
        </span>
      </div>

      {/* Subtle 2px progress track */}
      <div
        aria-hidden="true"
        className="mt-2 h-0.5 w-full overflow-hidden rounded-full bg-bg/40"
      >
        <div
          className={[
            "h-full origin-left rounded-full transition-all duration-700 ease-out",
            barClasses,
          ].join(" ")}
          style={{ width: `${Math.round(progressRatio * 100)}%` }}
        />
      </div>
    </motion.div>
  );
}

"use client";

import * as React from "react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  DialogTrigger as AriaDialogTrigger,
  Popover as AriaPopover,
} from "react-aria-components";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiArrowDownSLine, RiTimeLine } from "@remixicon/react";

const HOURS = ["12", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] as const;
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

function parseTimeParts(value: string): {
  hour: string;
  minute: string;
  meridiem: "AM" | "PM";
} {
  const trimmed = value.trim();
  const match12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (match12) {
    const hNum = Number.parseInt(match12[1], 10);
    const hour = String(hNum >= 1 && hNum <= 12 ? hNum : 12);
    const minute = match12[2];
    const meridiem = match12[3].toUpperCase() === "PM" ? "PM" : "AM";
    return { hour, minute, meridiem };
  }
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const h24 = Number.parseInt(match24[1], 10);
    const meridiem: "AM" | "PM" = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return { hour: String(h12), minute: match24[2], meridiem };
  }
  return { hour: "10", minute: "00", meridiem: "AM" };
}

function formatTimeParts(
  hour: string,
  minute: string,
  meridiem: "AM" | "PM"
): string {
  return `${hour}:${minute} ${meridiem}`;
}

export interface TimePickerProps {
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel?: string;
  compact?: boolean;
}

export function TimePicker({
  value,
  onChange,
  ariaLabel = "Select time",
  compact = false,
}: TimePickerProps) {
  const prefersReducedMotion = useReducedMotion();
  const instanceId = React.useId();
  const [isOpen, setIsOpen] = React.useState(false);

  const parsed = React.useMemo(() => parseTimeParts(value), [value]);
  const hourListRef = React.useRef<HTMLDivElement | null>(null);
  const minuteListRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      const hEl = hourListRef.current?.querySelector<HTMLElement>(
        `[data-hour="${parsed.hour}"]`
      );
      const mEl = minuteListRef.current?.querySelector<HTMLElement>(
        `[data-minute="${parsed.minute}"]`
      );
      hEl?.scrollIntoView({ block: "center" });
      mEl?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, parsed.hour, parsed.minute]);

  const updateParts = (
    next: Partial<{ hour: string; minute: string; meridiem: "AM" | "PM" }>
  ) => {
    onChange(
      formatTimeParts(
        next.hour ?? parsed.hour,
        next.minute ?? parsed.minute,
        next.meridiem ?? parsed.meridiem
      )
    );
  };

  return (
    <AriaDialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <AriaButton
        aria-label={ariaLabel}
        className={[
          "flex w-full items-center justify-between gap-2 rounded-lg border bg-bg px-3 text-left font-normal text-ink outline-none transition-colors cursor-pointer",
          compact ? "h-10 text-xs" : "mt-1 h-11 text-sm",
          isOpen
            ? "border-gold ring-2 ring-gold/20"
            : "border-line hover:border-gold/50 focus-visible:border-gold",
        ].join(" ")}
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <RiTimeLine
            className="h-4 w-4 shrink-0 text-gold"
            aria-hidden="true"
          />
          <span className="truncate font-medium tabular-nums">
            {value || "Select time"}
          </span>
        </span>
        <RiArrowDownSLine
          aria-hidden="true"
          className={[
            "h-4 w-4 shrink-0 text-muted transition-transform duration-200",
            isOpen ? "rotate-180 text-gold" : "",
          ].join(" ")}
        />
      </AriaButton>

      <AriaPopover
        placement="bottom start"
        offset={6}
        className="z-50 outline-none"
      >
        <AriaDialog aria-label={ariaLabel} className="outline-none">
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: -4 }
                }
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: -4 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.12 }
                    : { type: "spring", bounce: 0, duration: 0.24 }
                }
                className="glass-chrome w-[252px] origin-top rounded-2xl border border-white/15 bg-surface/95 p-3 shadow-2xl backdrop-blur-xl"
              >
                {/* AM / PM segmented control with sliding spring pill */}
                <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-bg/70 p-1">
                  {(["AM", "PM"] as const).map((period) => {
                    const isActive = parsed.meridiem === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => updateParts({ meridiem: period })}
                        className={[
                          "relative min-h-[36px] rounded-lg text-xs font-bold cursor-pointer transition-colors",
                          isActive ? "text-bg" : "text-muted hover:text-ink",
                        ].join(" ")}
                      >
                        {isActive && (
                          <motion.span
                            layoutId={`timepicker-meridiem-${instanceId}`}
                            transition={
                              prefersReducedMotion
                                ? { duration: 0.01 }
                                : {
                                    type: "spring",
                                    bounce: 0.12,
                                    duration: 0.28,
                                  }
                            }
                            className="absolute inset-0 rounded-lg bg-gold shadow-sm"
                          />
                        )}
                        <span className="relative z-10">{period}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Hour & Minute columns */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="mb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Hour
                    </p>
                    <div
                      ref={hourListRef}
                      className="h-44 space-y-1 overflow-y-auto rounded-xl border border-line/70 bg-bg/50 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {HOURS.map((h) => {
                        const selected = parsed.hour === h;
                        return (
                          <motion.button
                            key={h}
                            type="button"
                            data-hour={h}
                            whileTap={
                              prefersReducedMotion ? undefined : { scale: 0.95 }
                            }
                            onClick={() => updateParts({ hour: h })}
                            className={[
                              "flex min-h-[36px] w-full items-center justify-center rounded-lg text-sm tabular-nums cursor-pointer transition-colors",
                              selected
                                ? "bg-gold font-bold text-bg shadow-sm"
                                : "font-medium text-ink hover:bg-surface-elevated",
                            ].join(" ")}
                          >
                            {h}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1 text-center text-[10px] font-semibold uppercase tracking-wider text-muted">
                      Min
                    </p>
                    <div
                      ref={minuteListRef}
                      className="h-44 space-y-1 overflow-y-auto rounded-xl border border-line/70 bg-bg/50 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {MINUTES.map((m) => {
                        const selected = parsed.minute === m;
                        return (
                          <motion.button
                            key={m}
                            type="button"
                            data-minute={m}
                            whileTap={
                              prefersReducedMotion ? undefined : { scale: 0.95 }
                            }
                            onClick={() => updateParts({ minute: m })}
                            className={[
                              "flex min-h-[36px] w-full items-center justify-center rounded-lg text-sm tabular-nums cursor-pointer transition-colors",
                              selected
                                ? "bg-gold font-bold text-bg shadow-sm"
                                : "font-medium text-ink hover:bg-surface-elevated",
                            ].join(" ")}
                          >
                            {m}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Footer summary + Done */}
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
                  <span className="text-xs font-semibold tabular-nums text-gold">
                    {formatTimeParts(
                      parsed.hour,
                      parsed.minute,
                      parsed.meridiem
                    )}
                  </span>
                  <motion.button
                    type="button"
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: 0.95 }
                    }
                    onClick={() => setIsOpen(false)}
                    className="min-h-[36px] rounded-lg bg-gold px-4 text-xs font-bold text-bg cursor-pointer"
                  >
                    Done
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </AriaDialog>
      </AriaPopover>
    </AriaDialogTrigger>
  );
}

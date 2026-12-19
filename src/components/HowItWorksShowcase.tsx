"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  RiCheckLine,
  RiQrScan2Line,
  RiSmartphoneLine,
  RiTicket2Line,
} from "@remixicon/react";
import { useTheatreName } from "@/components/CartContext";
import { FoodArt } from "@/components/FoodArt";

type StepId = 0 | 1 | 2;

const STEPS = [
  {
    id: 0 as StepId,
    number: "1",
    title: "Scan QR & seat check-in",
    description:
      "Scan your seat QR, verify your screen, and enter your seat details to open the menu.",
    icon: RiQrScan2Line,
  },
  {
    id: 1 as StepId,
    number: "2",
    title: "Pick snacks & pay",
    description:
      "Add popcorn, drinks, or combos to your cart and pay via UPI within the 5-minute order hold.",
    icon: RiSmartphoneLine,
  },
  {
    id: 2 as StepId,
    number: "3",
    title: "Track & collect with token",
    description:
      "Watch live kitchen updates on your e-bill and pick up your packed order at the interval when your token is ready.",
    icon: RiTicket2Line,
  },
] as const;

const PREVIEW_SCREENS = [
  {
    screenNumber: 1,
    movieName: "Pushpa 2: The Rule",
    showTime: "6:15 PM",
    open: true,
  },
  {
    screenNumber: 2,
    movieName: "Kalki 2898 AD",
    showTime: "6:45 PM",
    open: true,
  },
  {
    screenNumber: 3,
    movieName: "Amaran",
    showTime: "7:00 PM",
    open: false,
  },
] as const;

const KITCHEN_STAGES = [
  {
    key: "paid",
    label: "Paid",
    subtitle: "₹483 · UPI confirmed",
    ready: false,
  },
  {
    key: "accepted",
    label: "Order Accepted",
    subtitle: "Confirmed by kitchen",
    ready: false,
  },
  {
    key: "preparing",
    label: "Preparing & Packing",
    subtitle: "Packing your snacks",
    ready: false,
  },
  {
    key: "ready",
    label: "Packed / Ready",
    subtitle: "Waiting on shelf · A-042",
    ready: true,
  },
] as const;

export function HowItWorksShowcase() {
  const prefersReducedMotion = useReducedMotion();
  const theatreName = useTheatreName();
  const [activeStep, setActiveStep] = React.useState<StepId>(0);
  const [direction, setDirection] = React.useState<1 | -1>(1);
  const [selectedScreen, setSelectedScreen] = React.useState<number>(2);
  const [checkedIn, setCheckedIn] = React.useState(false);
  const [demoPaid, setDemoPaid] = React.useState(false);
  const [kitchenStage, setKitchenStage] = React.useState<number>(0);
  const [stagePaused, setStagePaused] = React.useState(false);
  const [paused, setPaused] = React.useState(false);

  const spring = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, bounce: 0, duration: 0.36 };

  React.useEffect(() => {
    if (paused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveStep((prev) => (((prev + 1) % 3) as StepId));
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused, prefersReducedMotion]);

  // Animate Step 3 kitchen progression so the timeline & ticket color transition live
  React.useEffect(() => {
    if (activeStep !== 2 || stagePaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setKitchenStage((prev) => (prev + 1) % KITCHEN_STAGES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [activeStep, stagePaused, prefersReducedMotion]);

  const selectStep = (step: StepId) => {
    setPaused(true);
    setDirection(step >= activeStep ? 1 : -1);
    setActiveStep(step);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      selectStep(((activeStep + 1) % 3) as StepId);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      selectStep(((activeStep + 2) % 3) as StepId);
    }
  };

  const currentScreen =
    PREVIEW_SCREENS.find((s) => s.screenNumber === selectedScreen) ??
    PREVIEW_SCREENS[1];

  return (
    <motion.section
      aria-labelledby="how-it-works-heading"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={
        prefersReducedMotion
          ? { duration: 0.01 }
          : { type: "spring", bounce: 0, duration: 0.36 }
      }
      className="mt-14"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="text-center">
        <h3
          id="how-it-works-heading"
          className="font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl"
        >
          Order in three steps
        </h3>
        <p className="mt-1.5 text-sm text-muted">
          Tap a step to preview the real flow inside {theatreName}.
        </p>
      </div>

      <div className="mt-7 grid items-stretch gap-4 lg:grid-cols-[1fr_1.05fr]">
        {/* Left: Interactive step selector */}
        <div
          role="tablist"
          aria-label="How ordering works"
          onKeyDown={handleKeyDown}
          className="flex flex-col gap-3"
        >
          {STEPS.map((step) => {
            const isActive = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                id={`how-step-tab-${step.id}`}
                aria-selected={isActive}
                aria-controls="how-step-panel"
                onClick={() => selectStep(step.id)}
                className={[
                  "relative flex min-h-[44px] w-full items-start gap-4 rounded-[18px] border p-4 text-left transition-colors active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                  isActive
                    ? "border-gold/60 bg-surface/90 text-ink shadow-[0_10px_30px_-14px_color-mix(in_srgb,var(--color-gold)_35%,transparent)]"
                    : "border-white/10 bg-surface/40 text-muted hover:border-white/20 hover:text-ink",
                ].join(" ")}
              >
                <span
                  className={[
                    "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors",
                    isActive
                      ? "bg-gold text-bg"
                      : "border border-white/15 bg-bg/60 text-muted",
                  ].join(" ")}
                >
                  {step.number}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold tracking-[-0.01em] text-ink">
                    {step.title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {step.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Live interactive preview card */}
        <div
          id="how-step-panel"
          role="tabpanel"
          aria-labelledby={`how-step-tab-${activeStep}`}
          className="glass-chrome relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-[22px] border border-white/10 p-6"
        >
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            {activeStep === 0 && (
              <motion.div
                key="step-0"
                custom={direction}
                variants={{
                  enter: (dir: number) =>
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: dir * 24 },
                  center: { opacity: 1, x: 0 },
                  exit: (dir: number) =>
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: dir * -24 },
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={spring}
                className="flex flex-1 flex-col justify-center"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
                    <RiQrScan2Line className="size-4" aria-hidden="true" />
                    Seat check-in
                  </span>
                  <span
                    className={[
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      currentScreen.open
                        ? "bg-ok/15 text-ok"
                        : "bg-danger/15 text-danger",
                    ].join(" ")}
                  >
                    {currentScreen.open ? "Open" : "Closed"}
                  </span>
                </div>

                <h4 className="mt-2 font-display text-xl font-bold text-ink">
                  Screen {currentScreen.screenNumber} · {currentScreen.movieName}
                </h4>

                <div className="mt-3 flex flex-wrap gap-2">
                  {PREVIEW_SCREENS.map((scr) => {
                    const picked = selectedScreen === scr.screenNumber;
                    return (
                      <button
                        key={scr.screenNumber}
                        type="button"
                        onClick={() => {
                          setPaused(true);
                          setSelectedScreen(scr.screenNumber);
                          setCheckedIn(false);
                        }}
                        className={[
                          "min-h-[40px] rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-[0.97] cursor-pointer",
                          picked
                            ? "border-gold bg-gold text-bg"
                            : "border-white/15 bg-bg/60 text-muted hover:border-white/30 hover:text-ink",
                        ].join(" ")}
                      >
                        Screen {scr.screenNumber}
                      </button>
                    );
                  })}
                </div>

                {currentScreen.open ? (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-white/10 bg-bg/65 p-3.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-muted">
                          Seat number
                        </span>
                        <div className="mt-1 flex h-9 w-full items-center rounded-lg border border-white/15 bg-surface px-2.5 text-xs font-semibold text-ink">
                          J-12
                        </div>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold text-muted">
                          Your name
                        </span>
                        <div className="mt-1 flex h-9 w-full items-center rounded-lg border border-white/15 bg-surface px-2.5 text-xs text-ink">
                          Rahul Sharma
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-semibold text-muted">
                          Phone number
                        </span>
                        <div className="mt-1 flex h-9 w-full items-center rounded-lg border border-white/15 bg-surface px-2.5 text-xs text-ink">
                          +91 XXXXX XXXXX
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPaused(true);
                          setCheckedIn((v) => !v);
                        }}
                        className={[
                          "h-9 shrink-0 rounded-lg px-3.5 text-xs font-bold transition-colors active:scale-[0.97] cursor-pointer",
                          checkedIn
                            ? "border border-ok/40 bg-ok/15 text-ok"
                            : "bg-gold text-bg",
                        ].join(" ")}
                      >
                        {checkedIn ? "✓ Menu open" : "Continue to menu"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 rounded-xl border border-danger/35 bg-danger/10 p-4 text-xs text-muted">
                    Ordering for Screen {currentScreen.screenNumber}
                    {currentScreen.showTime ? ` (${currentScreen.showTime})` : ""} has closed before the interval.
                  </div>
                )}
              </motion.div>
            )}

            {activeStep === 1 && (
              <motion.div
                key="step-1"
                custom={direction}
                variants={{
                  enter: (dir: number) =>
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: dir * 24 },
                  center: { opacity: 1, x: 0 },
                  exit: (dir: number) =>
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: dir * -24 },
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={spring}
                className="flex flex-1 flex-col justify-center"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
                    <RiSmartphoneLine className="size-4" aria-hidden="true" />
                    Menu &amp; UPI checkout
                  </span>
                  <span className="text-xs font-semibold text-muted">
                    Screen {currentScreen.screenNumber} · Seat J-12
                  </span>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {/* First half: Static non-clickable menu selection preview */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none flex flex-col justify-between rounded-xl border border-white/10 bg-bg/65 p-3"
                  >
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-semibold">
                        <span className="rounded-full bg-gold px-2 py-0.5 text-bg">
                          Top picks
                        </span>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-muted">
                          Popcorn
                        </span>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-muted">
                          Drinks
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-surface/80 p-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <FoodArt
                              icon="popcorn"
                              className="h-9 w-9 shrink-0 rounded-md"
                            />
                            <div className="min-w-0">
                              <p className="flex items-center gap-1 truncate text-xs font-semibold text-ink">
                                <span className="inline-block size-1.5 shrink-0 rounded-full bg-ok" />
                                Salted Large
                              </p>
                              <p className="text-[11px] text-muted tabular-nums">
                                ₹220
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-bold text-gold tabular-nums">
                            − 1 +
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-surface/80 p-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <FoodArt
                              icon="cola"
                              className="h-9 w-9 shrink-0 rounded-md"
                            />
                            <div className="min-w-0">
                              <p className="flex items-center gap-1 truncate text-xs font-semibold text-ink">
                                <span className="inline-block size-1.5 shrink-0 rounded-full bg-ok" />
                                Cola 500 ml
                              </p>
                              <p className="text-[11px] text-muted tabular-nums">
                                ₹120
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-bold text-gold tabular-nums">
                            − 2 +
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between rounded-lg bg-gold px-2.5 py-1.5 text-[11px] font-bold text-bg">
                      <span>3 items</span>
                      <span>View cart ›</span>
                    </div>
                  </div>

                  {/* Second half: Paying page preview */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-bg/65 p-3">
                    <div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-gold">
                          Order bill
                        </span>
                        <span className="text-muted">5:00 hold</span>
                      </div>

                      <div className="mt-2 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-muted">
                            1× Salted + 2× Cola
                          </span>
                          <span className="font-semibold tabular-nums text-ink">
                            ₹460
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-muted">
                          <span>Taxes (5%)</span>
                          <span className="tabular-nums">₹23</span>
                        </div>
                        <div className="flex items-center justify-between border-t border-white/10 pt-1.5 font-bold text-ink">
                          <span>Total to pay</span>
                          <span className="font-display text-base text-gold tabular-nums">
                            ₹483
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPaused(true);
                        setDemoPaid((v) => !v);
                      }}
                      className={[
                        "mt-3 min-h-[40px] w-full rounded-lg px-3 text-xs font-bold transition-colors active:scale-[0.98] cursor-pointer",
                        demoPaid
                          ? "border border-ok/40 bg-ok/15 text-ok"
                          : "bg-gold text-bg",
                      ].join(" ")}
                    >
                      {demoPaid
                        ? "✓ Paid · Token A-042"
                        : "Pay securely · ₹483"}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeStep === 2 && (
              <motion.div
                key="step-2"
                custom={direction}
                variants={{
                  enter: (dir: number) =>
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: dir * 24 },
                  center: { opacity: 1, x: 0 },
                  exit: (dir: number) =>
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: dir * -24 },
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={spring}
                className="flex flex-1 flex-col justify-center"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
                    <RiTicket2Line className="size-4" aria-hidden="true" />
                    Live e-bill
                  </span>
                  <span className="text-xs font-semibold text-muted">
                    Tap a stage to inspect
                  </span>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {/* Left half: Vertical kitchen status timeline */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-bg/65 p-3">
                    <div className="space-y-1.5">
                      {KITCHEN_STAGES.map((stage, idx) => {
                        const done = idx < kitchenStage;
                        const active = idx === kitchenStage;
                        const isReadyStage = stage.ready && active;
                        return (
                          <button
                            key={stage.key}
                            type="button"
                            onClick={() => {
                              setPaused(true);
                              setStagePaused(true);
                              setKitchenStage(idx);
                            }}
                            className={[
                              "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer",
                              active
                                ? isReadyStage
                                  ? "bg-ok/15"
                                  : "bg-gold/12"
                                : "hover:bg-white/5",
                            ].join(" ")}
                          >
                            <span
                              className={[
                                "grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold transition-colors",
                                done || isReadyStage
                                  ? "bg-ok text-bg"
                                  : active
                                    ? "bg-gold text-bg"
                                    : "border border-white/20 text-muted",
                              ].join(" ")}
                            >
                              {done || isReadyStage ? (
                                <RiCheckLine className="size-3" aria-hidden="true" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                className={[
                                  "truncate text-xs font-semibold",
                                  active || done ? "text-ink" : "text-muted",
                                ].join(" ")}
                              >
                                {stage.label}
                              </p>
                              {active && (
                                <p className="truncate text-[10px] text-muted">
                                  {stage.subtitle}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right half: Color-changing TokenTicket preview */}
                  {(() => {
                    const currentStage = KITCHEN_STAGES[kitchenStage];
                    const isReady = currentStage.ready;
                    return (
                      <motion.div
                        layout={false}
                        animate={{
                          borderColor: isReady
                            ? "rgba(34, 197, 94, 0.55)"
                            : "rgba(245, 196, 81, 0.45)",
                        }}
                        transition={{ duration: 0.28 }}
                        className={[
                          "flex flex-col justify-between rounded-xl border p-3.5 text-center transition-colors",
                          isReady
                            ? "bg-ok/10 shadow-[0_10px_26px_-12px_rgba(34,197,94,0.4)]"
                            : "bg-gold/5 shadow-[0_10px_26px_-12px_rgba(245,196,81,0.28)]",
                        ].join(" ")}
                      >
                        <div className="flex items-center justify-between text-[10px] font-semibold text-muted">
                          <span>{theatreName}</span>
                          <span>Screen {currentScreen.screenNumber} · J-12</span>
                        </div>

                        <div className="my-2">
                          <p
                            className={[
                              "font-display text-4xl font-bold tracking-wider transition-colors",
                              isReady ? "text-ok" : "text-gold",
                            ].join(" ")}
                          >
                            A-042
                          </p>
                          <p className="mt-1 text-[11px] font-medium text-muted">
                            {currentStage.subtitle}
                          </p>
                        </div>

                        <div
                          className={[
                            "rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide transition-colors",
                            isReady
                              ? "bg-ok text-bg"
                              : "bg-gold/20 text-gold",
                          ].join(" ")}
                        >
                          {isReady ? "Ready to collect" : currentStage.label}
                        </div>
                      </motion.div>
                    );
                  })()}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom step progress bar (transform-only GPU animation) */}
          <div
            aria-hidden="true"
            className="mt-5 h-1 w-full overflow-hidden rounded-full bg-white/10"
          >
            <motion.div
              className="h-full w-full origin-left rounded-full bg-gold"
              animate={{ scaleX: (activeStep + 1) / 3 }}
              transition={spring}
            />
          </div>
        </div>
      </div>
    </motion.section>
  );
}

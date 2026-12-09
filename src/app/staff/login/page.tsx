"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  RiArrowRightLine,
  RiDeleteBack2Line,
  RiLock2Line,
} from "@remixicon/react";
import { StaffHeader } from "@/components/StaffHeader";
import { Button } from "@/components/base/buttons/button";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

export default function StaffLoginPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [pin, setPin] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState(false);

  const submitPin = React.useCallback(
    async (code: string) => {
      if (verifying) return;
      if (code.length !== 4) {
        setError("Enter all 4 digits.");
        return;
      }
      setVerifying(true);
      setError(null);
      try {
        const res = await fetch("/api/staff/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: code }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ?? "Incorrect PIN. Please try again.");
          setPin("");
          return;
        }
        router.push("/staff");
      } catch {
        setError("Network error. Please retry.");
      } finally {
        setVerifying(false);
      }
    },
    [router, verifying]
  );

  const pushDigit = React.useCallback((digit: string) => {
    setError(null);
    setPin((prev) => (prev.length < 4 ? `${prev}${digit}` : prev));
  }, []);

  const popDigit = React.useCallback(() => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, []);

  // Support physical keyboards on desktop/laptop systems as well as touch keypads
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        popDigit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setError(null);
        setPin("");
      } else if (e.key === "Enter") {
        e.preventDefault();
        void submitPin(pin);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pin, pushDigit, popDigit, submitPin]);

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <StaffHeader active="login" />

      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-10">
        <div className="glass-chrome rounded-3xl border border-border-button-default p-6 text-center shadow-2xl">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-white/10 bg-surface-elevated text-gold">
            <RiLock2Line className="size-5" aria-hidden="true" />
          </div>

          <h1 className="mt-4 font-display text-2xl font-bold tracking-wide text-text-primary">
            ENTER STAFF PIN
          </h1>
          <p className="mt-1 text-xs text-text-tertiary">
            {error ? (
              <span className="font-semibold text-danger" role="alert">
                {error}
              </span>
            ) : (
              "4-digit kitchen access code"
            )}
          </p>

          {/* PIN indicator slots */}
          <motion.div
            aria-label="PIN progress"
            animate={
              error && !prefersReducedMotion
                ? { x: [-6, 6, -4, 4, 0] }
                : { x: 0 }
            }
            transition={{ duration: 0.32 }}
            className="my-6 flex justify-center gap-3.5"
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={[
                    "grid size-11 place-items-center rounded-xl border transition-colors",
                    error
                      ? "border-border-error-default bg-danger/10"
                      : filled
                        ? "border-gold/70 bg-gold/10"
                        : "border-border-button-default bg-surface/60",
                  ].join(" ")}
                >
                  <motion.span
                    initial={false}
                    animate={{
                      scale: filled ? 1 : 0.4,
                      opacity: filled ? 1 : 0.25,
                    }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: "spring", bounce: 0.25, duration: 0.22 }
                    }
                    className={[
                      "size-3 rounded-full",
                      filled ? "bg-gold" : "bg-text-tertiary",
                    ].join(" ")}
                  />
                </div>
              );
            })}
          </motion.div>

          {/* Tactile iOS-style numeric keypad */}
          <div className="grid grid-cols-3 gap-2.5">
            {DIGITS.map((digit) => (
              <motion.button
                key={digit}
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                transition={{ type: "spring", bounce: 0, duration: 0.14 }}
                onClick={() => pushDigit(digit)}
                className="min-h-[56px] rounded-2xl border border-border-button-default bg-surface/80 font-display text-xl font-semibold tabular-nums text-text-primary transition-colors hover:border-gold/40 hover:bg-surface-elevated cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                {digit}
              </motion.button>
            ))}

            <motion.button
              type="button"
              aria-label="Clear PIN"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
              transition={{ type: "spring", bounce: 0, duration: 0.14 }}
              onClick={() => {
                setError(null);
                setPin("");
              }}
              disabled={pin.length === 0}
              className="min-h-[56px] rounded-2xl border border-border-button-default bg-surface/40 text-xs font-semibold text-text-secondary transition-colors hover:text-text-primary disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              Clear
            </motion.button>

            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
              transition={{ type: "spring", bounce: 0, duration: 0.14 }}
              onClick={() => pushDigit("0")}
              className="min-h-[56px] rounded-2xl border border-border-button-default bg-surface/80 font-display text-xl font-semibold tabular-nums text-text-primary transition-colors hover:border-gold/40 hover:bg-surface-elevated cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              0
            </motion.button>

            <motion.button
              type="button"
              aria-label="Delete last digit"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
              transition={{ type: "spring", bounce: 0, duration: 0.14 }}
              onClick={popDigit}
              disabled={pin.length === 0}
              className="grid min-h-[56px] place-items-center rounded-2xl border border-border-button-default bg-surface/40 text-text-secondary transition-colors hover:text-text-primary disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              <RiDeleteBack2Line className="size-5" aria-hidden="true" />
            </motion.button>
          </div>

          <div className="mt-4">
            <Button
              type="button"
              variant="primary"
              size="medium"
              trailingIcon={RiArrowRightLine}
              disabled={verifying}
              onClick={() => void submitPin(pin)}
              className="min-h-[48px] w-full justify-center"
            >
              {verifying ? "Checking..." : "Unlock kitchen"}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

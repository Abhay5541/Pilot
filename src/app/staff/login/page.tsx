"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { RiDeleteBack2Line, RiLock2Line } from "@remixicon/react";
import { hapticError, hapticTap } from "@/lib/haptics";
import { useTheatreName } from "@/components/CartContext";
import { Spinner } from "@/components/base/spinner/spinner";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

export default function StaffLoginPage() {
  const router = useRouter();
  const theatreName = useTheatreName();
  const prefersReducedMotion = useReducedMotion();
  const [pin, setPin] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState(false);
  const verifyingRef = React.useRef(false);

  const submitPin = React.useCallback(
    async (code: string) => {
      if (verifyingRef.current || verifying || code.length !== 4) return;
      verifyingRef.current = true;
      setVerifying(true);
      setError(null);
      try {
        const res = await fetch("/api/staff/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: code }),
        });
        if (!res.ok) {
          hapticError();
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ?? "Incorrect PIN. Please try again.");
          setPin("");
          return;
        }
        router.push("/staff");
      } catch {
        setError("Network error. Please retry.");
        setPin("");
      } finally {
        verifyingRef.current = false;
        setVerifying(false);
      }
    },
    [router, verifying]
  );

  const pushDigit = React.useCallback(
    (digit: string) => {
      if (verifyingRef.current || verifying) return;
      hapticTap();
      setError(null);
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = `${prev}${digit}`;
        if (next.length === 4) {
          queueMicrotask(() => {
            void submitPin(next);
          });
        }
        return next;
      });
    },
    [submitPin, verifying]
  );

  const popDigit = React.useCallback(() => {
    if (verifying) return;
    hapticTap();
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, [verifying]);

  const clearPin = React.useCallback(() => {
    if (verifying) return;
    setError(null);
    setPin("");
  }, [verifying]);

  // Support physical keyboards on desktop/laptop systems as well as touch keypads
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        popDigit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        clearPin();
      } else if (e.key === "Enter" && pin.length === 4) {
        e.preventDefault();
        void submitPin(pin);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearPin, pin, popDigit, pushDigit, submitPin]);

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg p-5 text-ink">
      <Image
        src="/images/cinema-backdrop.webp"
        alt=""
        aria-hidden="true"
        fill
        priority
        quality={70}
        sizes="100vw"
        className="pointer-events-none object-cover opacity-25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,color-mix(in_srgb,var(--color-gold)_14%,transparent)_0%,var(--color-bg)_72%)]"
      />

      <motion.div
        initial={
          prefersReducedMotion
            ? { opacity: 0 }
            : { opacity: 0, y: 16, scale: 0.97 }
        }
        animate={
          prefersReducedMotion
            ? { opacity: 1 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{ type: "spring", bounce: 0, duration: 0.42 }}
        className="glass-chrome relative z-10 w-full max-w-sm rounded-[24px] border border-white/15 p-6 text-center shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]"
      >
        <div
          aria-hidden="true"
          className="mx-auto grid h-11 w-11 place-items-center rounded-[12px] bg-gold text-bg shadow-[0_6px_18px_-4px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]"
        >
          <RiLock2Line className="size-5" />
        </div>

        <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-gold">
          {theatreName}
        </p>
        <h1 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-ink">
          ENTER STAFF PIN
        </h1>

        <div className="mt-1.5 flex min-h-[20px] items-center justify-center text-xs">
          {verifying ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-muted">
              <Spinner size="sm" aria-hidden />
              Verifying...
            </span>
          ) : error ? (
            <span className="font-semibold text-danger" role="alert">
              {error}
            </span>
          ) : null}
        </div>

        {/* PIN dot indicators */}
        <motion.div
          aria-label={`PIN progress: ${pin.length} of 4 digits entered`}
          animate={
            error && !prefersReducedMotion
              ? { x: [-6, 6, -4, 4, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.32 }}
          className="my-5 flex justify-center gap-3.5"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <motion.span
                key={idx}
                initial={false}
                animate={{
                  scale: filled ? 1.15 : 1,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.01 }
                    : { type: "spring", bounce: 0.3, duration: 0.22 }
                }
                className={[
                  "size-3.5 rounded-full border transition-colors",
                  error
                    ? "border-danger bg-danger/40"
                    : filled
                      ? "border-gold bg-gold shadow-[0_0_12px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]"
                      : "border-white/25 bg-white/10",
                ].join(" ")}
              />
            );
          })}
        </motion.div>

        {/* Circular iOS-style numeric keypad */}
        <div className="ph-no-capture mx-auto grid max-w-[244px] grid-cols-3 justify-items-center gap-3">
          {DIGITS.map((digit) => (
            <motion.button
              key={digit}
              type="button"
              disabled={verifying}
              aria-label={`Digit ${digit}`}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
              transition={{ type: "spring", bounce: 0, duration: 0.16 }}
              onClick={() => pushDigit(digit)}
              className="grid size-16 select-none place-items-center rounded-full border border-white/10 bg-surface-elevated/90 font-display text-2xl font-bold text-ink transition-colors hover:border-gold/50 hover:bg-surface-elevated active:border-gold cursor-pointer disabled:opacity-50"
            >
              {digit}
            </motion.button>
          ))}

          <button
            type="button"
            disabled={verifying || pin.length === 0}
            aria-label="Clear PIN"
            onClick={clearPin}
            className="grid size-16 select-none place-items-center rounded-full text-xs font-semibold text-muted transition-colors hover:text-ink cursor-pointer disabled:opacity-40"
          >
            Clear
          </button>

          <motion.button
            type="button"
            disabled={verifying}
            aria-label="Digit 0"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
            transition={{ type: "spring", bounce: 0, duration: 0.16 }}
            onClick={() => pushDigit("0")}
            className="grid size-16 select-none place-items-center rounded-full border border-white/10 bg-surface-elevated/90 font-display text-2xl font-bold text-ink transition-colors hover:border-gold/50 hover:bg-surface-elevated active:border-gold cursor-pointer disabled:opacity-50"
          >
            0
          </motion.button>

          <button
            type="button"
            disabled={verifying || pin.length === 0}
            aria-label="Backspace"
            onClick={popDigit}
            className="grid size-16 select-none place-items-center rounded-full text-muted transition-colors hover:text-ink cursor-pointer disabled:opacity-40"
          >
            <RiDeleteBack2Line className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center text-xs font-medium text-muted underline hover:text-ink"
          >
            Back to theatre home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

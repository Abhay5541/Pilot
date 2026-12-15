"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useTheatreName } from "@/components/CartContext";
import { ShakeOnError } from "@/components/ShakeOnError";

export default function AdminLoginPage() {
  const router = useRouter();
  const theatreName = useTheatreName();
  const prefersReducedMotion = useReducedMotion();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [signingIn, setSigningIn] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [shakeKey, setShakeKey] = React.useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signingIn) return;
    setSigningIn(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Invalid email or password.");
        setShakeKey((k) => k + 1);
        return;
      }
      router.push("/admin/dashboard");
    } catch {
      setError("Network error. Please retry.");
      setShakeKey((k) => k + 1);
    } finally {
      setSigningIn(false);
    }
  };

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
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,color-mix(in_srgb,var(--color-gold)_14%,transparent)_0%,var(--color-bg)_72%)]"
      />

      <ShakeOnError shakeKey={shakeKey} className="relative z-10 w-full max-w-sm">
        <motion.form
          onSubmit={handleSubmit}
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
          className="glass-chrome w-full rounded-[24px] border border-white/15 p-6 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]"
        >
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-gold text-bg shadow-[0_6px_18px_-4px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gold">
              {theatreName}
            </p>
            <h1 className="font-display text-2xl font-bold leading-tight">
              ADMIN SIGN IN
            </h1>
          </div>
        </div>

        <p className="mt-2 text-xs text-muted">
          Manage menu items, screen timings, QR codes, and reports.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold text-ink"
            >
              Email
            </label>
            <div className="group relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </span>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="admin@cinema.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 w-full rounded-xl border border-line bg-bg/85 pl-10 pr-3.5 text-base text-ink outline-none transition-colors focus:border-gold sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-ink"
            >
              Password
            </label>
            <div className="group relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter admin password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-line bg-bg/85 pl-10 pr-12 text-base text-ink outline-none transition-colors focus:border-gold sm:text-sm"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink cursor-pointer"
              >
                {showPassword ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
                    <path d="M1 1l22 22" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-danger bg-danger/15 px-3.5 py-2.5 text-xs font-medium text-ink"
          >
            {error}
          </div>
        )}

        <motion.button
          type="submit"
          disabled={signingIn}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
          transition={{ type: "spring", bounce: 0, duration: 0.2 }}
          className="mt-6 min-h-[48px] w-full rounded-xl bg-gold py-3 font-bold text-bg shadow-[0_8px_22px_-6px_color-mix(in_srgb,var(--color-gold)_55%,transparent)] cursor-pointer disabled:opacity-60"
        >
          {signingIn ? "Signing in..." : "Sign in ›"}
        </motion.button>

        <div className="mt-4 text-center">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center text-xs font-medium text-muted underline hover:text-ink"
          >
            Back to theatre home
          </Link>
        </div>
      </motion.form>
      </ShakeOnError>
    </div>
  );
}

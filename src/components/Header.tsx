"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheatreName } from "./CartContext";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  backHref?: string;
  brandIcon?: boolean;
  rightSlot?: React.ReactNode;
  maxWidthClass?: string;
}

export function Header({
  title,
  subtitle,
  showBack = false,
  backHref,
  brandIcon = false,
  rightSlot,
  maxWidthClass = "max-w-5xl",
}: HeaderProps) {
  const router = useRouter();
  const liveTheatreName = useTheatreName();
  const displayTitle =
    brandIcon && title === "GRAND CINEMA" ? liveTheatreName : title;

  const handleBack = () => {
    if (backHref) {
      router.push(backHref);
    } else {
      router.back();
    }
  };

  return (
    <header className="w-full px-4 pt-3">
      <div
        className={`glass-chrome mx-auto flex w-full ${maxWidthClass} items-center gap-3 rounded-3xl border border-white/10 p-3`}
      >
        {showBack && (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="w-11 h-11 shrink-0 rounded-full bg-surface border border-line text-ink text-[22px] inline-flex items-center justify-center transition-transform duration-150 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            ‹
          </button>
        )}

        {brandIcon && !showBack && (
          <Link
            href="/"
            aria-label="Go to home"
            className="w-10 h-10 shrink-0 rounded-xl bg-gold flex items-center justify-center shadow-[0_4px_14px_-4px_color-mix(in_srgb,var(--color-gold)_55%,transparent)] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              strokeWidth="2.2"
              className="stroke-bg"
            >
              <path d="M3 8a2 2 0 0 0 0 8v2h18v-2a2 2 0 0 1 0-8V6H3z" />
            </svg>
          </Link>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg font-bold tracking-[-0.015em] leading-[1.12] text-ink line-clamp-2 sm:text-xl">
            {displayTitle}
          </h1>
          {subtitle && (
            <p className="text-[12px] text-muted truncate">{subtitle}</p>
          )}
        </div>

        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </header>
  );
}

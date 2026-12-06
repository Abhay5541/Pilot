"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  backHref?: string;
  brandIcon?: boolean;
  rightSlot?: React.ReactNode;
}

export function Header({
  title,
  subtitle,
  showBack = false,
  backHref,
  brandIcon = false,
  rightSlot,
}: HeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (backHref) {
      router.push(backHref);
    } else {
      router.back();
    }
  };

  return (
    <header className="glass-chrome sticky top-0 z-30 flex items-center gap-3 px-5 py-3.5 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-gradient-to-b after:from-bg/70 after:to-transparent">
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
        <div
          aria-hidden="true"
          className="w-10 h-10 shrink-0 rounded-[12px] bg-gold flex items-center justify-center shadow-[0_4px_14px_-4px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]"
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
        </div>
      )}

      <div className="min-w-0 flex-1">
        <h1 className="font-display text-xl font-bold tracking-[-0.015em] leading-[1.1] text-ink truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[12px] text-muted truncate">{subtitle}</p>
        )}
      </div>

      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </header>
  );
}

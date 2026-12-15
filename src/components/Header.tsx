"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheatreName } from "./CartContext";
import { BrandLogo, PRODUCT_NAME } from "./BrandMark";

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
            className="shrink-0 rounded-xl transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <BrandLogo />
          </Link>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg font-bold tracking-[-0.015em] leading-[1.12] text-ink line-clamp-2 sm:text-xl">
            {displayTitle}
          </h1>
          <p className="truncate text-[12px] text-muted">
            <span className="font-semibold text-gold/90">{PRODUCT_NAME}</span>
            {subtitle ? ` · ${subtitle}` : ""}
          </p>
        </div>

        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </header>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";

// Placeholder product name — replace with your final brand name.
export const PRODUCT_NAME = "Product Name";

// Placeholder logo mark — replace the SVG inside with your final logo.
export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={[
        "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold text-bg shadow-[0_4px_14px_-4px_color-mix(in_srgb,var(--color-gold)_55%,transparent)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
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
        <path d="M3 8a2 2 0 0 0 0 8v2h18v-2a2 2 0 0 1 0-8V6H3z" />
      </svg>
    </span>
  );
}

export interface BrandMarkProps {
  theatreName: string;
  description?: string;
  roleBadge?: string;
  href?: string;
}

export function BrandMark({
  theatreName,
  description,
  roleBadge,
  href,
}: BrandMarkProps) {
  const content = (
    <div className="flex min-w-0 items-center gap-3">
      <BrandLogo />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-display text-lg font-bold tracking-wide text-ink">
            {theatreName}
          </span>
          {roleBadge && (
            <span className="shrink-0 rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold">
              {roleBadge}
            </span>
          )}
        </div>
        <p className="truncate text-xs text-muted">
          <span className="font-semibold text-gold/90">{PRODUCT_NAME}</span>
          {description ? ` · ${description}` : ""}
        </p>
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="min-w-0 rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        {content}
      </Link>
    );
  }

  return content;
}

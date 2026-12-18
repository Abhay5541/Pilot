"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";

export const PRODUCT_NAME = "CUEPOP";

export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={["relative block h-10 w-10 shrink-0", className]
        .filter(Boolean)
        .join(" ")}
    >
      <Image
        src="/images/cp-logo.webp"
        alt=""
        width={40}
        height={40}
        sizes="40px"
        priority
        className="h-full w-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
      />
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

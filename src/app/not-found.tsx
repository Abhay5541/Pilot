import Link from "next/link";
import { RiHome4Line, RiMovie2Line, RiSearchLine } from "@remixicon/react";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-bg px-6 text-center text-ink">
      <div className="w-full rounded-[24px] border border-line bg-surface p-6 depth-card">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-gold/35 bg-gold/15 text-gold">
          <RiMovie2Line className="h-8 w-8" aria-hidden="true" />
        </div>

        <h1 className="font-display mt-5 text-2xl font-bold tracking-wide">
          PAGE NOT FOUND
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">
          This link may have expired or the screen QR isn&apos;t active. Scan your
          seat QR code again or look up an existing order.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/find"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-gold px-4 text-sm font-bold text-bg transition-transform active:scale-[0.97]"
          >
            <RiSearchLine className="h-4 w-4" aria-hidden="true" />
            <span>Find my order</span>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[14px] border border-line bg-surface-elevated px-4 text-sm font-semibold text-ink transition-colors hover:border-gold/50"
          >
            <RiHome4Line className="h-4 w-4" aria-hidden="true" />
            <span>Go to home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

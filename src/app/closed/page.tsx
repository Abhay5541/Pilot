import Link from "next/link";
import { Card, Header } from "@/components";
import { THEATRE_CONFIG } from "@/lib/data";

export default function OrderingClosedPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
      <Header brandIcon title={THEATRE_CONFIG.name} subtitle="Interval snacks" />

      <main className="flex flex-1 flex-col justify-center px-5 py-6">
        <Card className="p-6 text-center">
          <div
            aria-hidden="true"
            className="mx-auto grid h-20 w-20 place-items-center rounded-2xl border border-gold/25 bg-gold/10 text-gold shadow-[0_12px_32px_-12px_color-mix(in_srgb,var(--color-gold)_40%,transparent)]"
          >
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="2.2" />
              <circle cx="12" cy="6.8" r="1.2" />
              <circle cx="16.5" cy="14.5" r="1.2" />
              <circle cx="7.5" cy="14.5" r="1.2" />
            </svg>
          </div>
          <h1 className="font-display mt-5 text-3xl font-bold tracking-wide">
            ORDERING IS CURRENTLY CLOSED
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Seat-side snack ordering opens 10 minutes before showtime and stays
            open through the interval. Snacks and drinks are still available at
            the lobby counter.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/find"
              className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] transition-transform active:scale-[0.98]"
            >
              Find my existing order
            </Link>
            <Link
              href="/"
              className="flex min-h-[48px] w-full items-center justify-center rounded-[14px] border border-line bg-surface text-sm font-semibold text-ink transition-colors hover:border-gold/50 active:scale-[0.98]"
            >
              Back to home
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}

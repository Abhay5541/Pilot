import Link from "next/link";
import { Card, Header } from "@/components";
import { THEATRE_CONFIG } from "@/lib/data";

export default function OrderingClosedPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
      <Header brandIcon title={THEATRE_CONFIG.name} subtitle="Interval snacks" />

      <main className="flex flex-1 flex-col justify-center px-5 py-6">
        <Card className="p-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold/15 text-gold">
            <svg
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" strokeLinecap="round" />
            </svg>
          </div>
          <h1 className="font-display mt-5 text-3xl font-bold tracking-wide">
            ORDERING CLOSED FOR THIS SHOW
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Online interval orders have wrapped up for this screen. You can
            still pick up snacks directly at the lobby counter.
          </p>
        </Card>
      </main>

      <div className="space-y-2.5 border-t border-line/70 bg-surface/90 px-5 pb-7 pt-4 backdrop-blur-md">
        <Link
          href={`/t/${THEATRE_CONFIG.slug}/s/2`}
          className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg"
        >
          Switch to an open screen
        </Link>
        <Link
          href="/find"
          className="flex min-h-[44px] w-full items-center justify-center rounded-[12px] border border-line font-semibold text-ink"
        >
          Find my existing order
        </Link>
      </div>
    </div>
  );
}

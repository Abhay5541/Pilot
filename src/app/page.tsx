import Link from "next/link";
import { Header, TokenTicket } from "@/components";
import { SpotlightShader } from "@/components/SpotlightShader";
import { LenisScroll } from "@/components/LenisScroll";
import { THEATRE_CONFIG } from "@/lib/data";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Scan your seat QR",
    copy: "Point your phone camera at the QR behind your seat. Your screen is pre-selected — just enter your seat number.",
  },
  {
    step: "02",
    title: "Order & pay with UPI",
    copy: "Pick popcorn, drinks, or combos in seconds and pay with Google Pay, PhonePe, or Paytm.",
  },
  {
    step: "03",
    title: "Collect with your token",
    copy: "Watch live kitchen status from your seat and pick up your packed bag when your token turns green.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-5xl flex-col text-ink">
      <SpotlightShader />
      <LenisScroll />

      <Header
        brandIcon
        title={THEATRE_CONFIG.name}
        subtitle="In-Seat QR Snack Ordering"
        rightSlot={
          <div className="flex items-center gap-2">
            <Link
              href="/find"
              className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:border-gold/60"
            >
              Find order
            </Link>
            <Link
              href={`/t/${THEATRE_CONFIG.slug}/s/2`}
              className="inline-flex min-h-[44px] items-center rounded-full bg-gold px-4 text-xs font-bold text-bg"
            >
              Live demo
            </Link>
          </div>
        }
      />

      <main className="flex-1 px-5 pb-14 pt-8">
        <section className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <span className="inline-block rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-gold">
              Built for Indian Cinemas
            </span>
            <h2 className="mt-4 font-display text-5xl font-bold leading-[1.02] tracking-[-0.02em] sm:text-6xl">
              SKIP THE INTERVAL SNACK QUEUE
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
              Moviegoers scan the QR code in their auditorium, order snacks from
              their seat, pay via UPI, and collect pre-packed orders when their
              live token turns ready.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={`/t/${THEATRE_CONFIG.slug}/s/2`}
                className="group relative inline-flex min-h-[52px] items-center justify-center overflow-hidden rounded-[14px] bg-gold px-6 text-base font-bold text-bg shadow-[0_6px_24px_-6px_color-mix(in_srgb,var(--color-gold)_55%,transparent)] transition-transform active:scale-[0.98]"
              >
                <span className="relative z-10">Try Screen 2 QR Demo ›</span>
              </Link>
              <Link
                href="/find"
                className="inline-flex min-h-[52px] items-center justify-center rounded-[14px] border border-line bg-surface px-6 text-base font-semibold text-ink hover:border-gold/60"
              >
                Find my order
              </Link>
            </div>
          </div>

          <div className="mx-auto w-full max-w-xs">
            <TokenTicket
              token="A-042"
              theatreName={THEATRE_CONFIG.name}
              screenNumber={2}
              movieName="Kalki 2898 AD"
              customerName="Rahul Sharma"
              seatNumber="J-12"
              status="ready"
            />
          </div>
        </section>

        <section className="mt-14">
          <h3 className="font-display text-2xl font-bold tracking-[-0.015em]">
            HOW IT WORKS
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="group relative overflow-hidden rounded-[18px] border border-line bg-surface/90 p-5 transition-colors hover:border-gold/50"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <span className="font-display text-sm font-bold text-gold">
                  {item.step}
                </span>
                <h4 className="mt-2 font-display text-xl font-bold text-ink">
                  {item.title}
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {item.copy}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-[20px] border border-line bg-surface/90 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-bold tracking-[-0.015em]">
                FOR CINEMA OPERATIONS
              </h3>
              <p className="mt-1 text-sm text-muted">
                Real-time Kitchen Display Board, live stock control, and
                per-screen QR poster generator.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/staff/login"
                className="inline-flex min-h-[44px] items-center rounded-[12px] border border-line bg-surface-elevated px-4 text-sm font-semibold text-ink hover:border-gold/60"
              >
                Kitchen login
              </Link>
              <Link
                href="/admin/login"
                className="inline-flex min-h-[44px] items-center rounded-[12px] border border-line bg-surface-elevated px-4 text-sm font-semibold text-ink hover:border-gold/60"
              >
                Manager login
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface/60 px-5 py-6 text-xs text-muted">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>{THEATRE_CONFIG.name} · In-Seat Interval Snack Ordering</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/find" className="hover:text-ink">
              Find order
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link href="/refund-policy" className="hover:text-ink">
              Refund policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

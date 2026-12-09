import Link from "next/link";
import { Card, Header } from "@/components";
import { AnimatedStateIcon } from "@/components/AnimatedStateIcon";
import { THEATRE_CONFIG } from "@/lib/data";

export default function InvalidQrPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
      <Header brandIcon title={THEATRE_CONFIG.name} subtitle="QR check" />

      <main className="flex flex-1 flex-col justify-center px-5 py-6">
        <Card className="p-6 text-center">
          <AnimatedStateIcon kind="ticket" />
          <h1 className="font-display mt-5 text-3xl font-bold tracking-wide">
            QR CODE NOT ACTIVE
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            This QR code is not active. Please scan the QR code inside your
            auditorium or at the lobby counter.
          </p>

          <div className="mt-6 space-y-3">
            <Link
              href="/find"
              className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] transition-transform active:scale-[0.98]"
            >
              Find my existing order
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center px-4 text-sm font-semibold text-muted underline underline-offset-4 transition-colors hover:text-ink"
            >
              Back to home
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}

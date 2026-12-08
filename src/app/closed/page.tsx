import Link from "next/link";
import { Card, Header } from "@/components";
import { AnimatedStateIcon } from "@/components/AnimatedStateIcon";
import { THEATRE_CONFIG } from "@/lib/data";

export default function OrderingClosedPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
      <Header brandIcon title={THEATRE_CONFIG.name} subtitle="Interval snacks" />

      <main className="flex flex-1 flex-col justify-center px-5 py-6">
        <Card className="p-6 text-center">
          <AnimatedStateIcon kind="clock" />
          <h1 className="font-display mt-5 text-3xl font-bold tracking-wide">
            ORDERING CLOSED FOR THIS SHOW
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Online interval orders have wrapped up for this screen. You can
            still pick up snacks directly at the lobby counter.
          </p>

          <div className="mt-6">
            <Link
              href="/find"
              className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] transition-transform active:scale-[0.98]"
            >
              Find my existing order
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}

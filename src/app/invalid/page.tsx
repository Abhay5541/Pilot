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
            This QR code does not match an active screen. Pick your screen
            below or scan the poster inside your hall.
          </p>
        </Card>
      </main>

      <div className="space-y-2.5 border-t border-line/70 bg-surface/90 px-5 pb-7 pt-4 backdrop-blur-md">
        <Link
          href="/"
          className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg"
        >
          Select your screen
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

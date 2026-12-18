import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Header, TokenTicket } from "@/components";
import { TheatreNameText } from "@/components/CartContext";
import { HowItWorksShowcase } from "@/components/HowItWorksShowcase";
import { LobbyScreenPicker } from "@/components/LobbyScreenPicker";
import { SpotlightShader } from "@/components/SpotlightShader";
import { getSettings, listScreens, THEATRE_CONFIG } from "@/lib/data";

function ScreenPickerSkeleton() {
  return (
    <div className="mt-7 space-y-3">
      <div className="h-[116px] animate-pulse rounded-[20px] border border-line bg-surface/80" />
      <div className="h-[48px] w-40 animate-pulse rounded-[14px] border border-line bg-surface/80" />
    </div>
  );
}

async function DynamicLobbyPicker() {
  await connection();
  try {
    const [allScreens, settings] = await Promise.all([
      listScreens(),
      getSettings(),
    ]);
    return (
      <LobbyScreenPicker
        theatreSlug={settings.slug}
        screens={allScreens}
        pauseAllOrdering={settings.pauseAllOrdering}
      />
    );
  } catch {
    return (
      <LobbyScreenPicker
        theatreSlug={THEATRE_CONFIG.slug}
        screens={[]}
        pauseAllOrdering={false}
      />
    );
  }
}

export default function HomePage() {
  return (
    <div className="relative flex min-h-dvh w-full flex-col text-ink">
      <SpotlightShader />

      <Header brandIcon title={THEATRE_CONFIG.name} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-14 pt-8">
        <section className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <span className="inline-block rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-gold">
              Built for Indian Cinemas
            </span>
            <h2 className="mt-4 font-display text-5xl font-bold leading-[1.02] tracking-[-0.02em] sm:text-6xl">
              MORE MOVIE. LESS WAITING.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
              Moviegoers scan the QR code in their auditorium, order food,
              drinks &amp; combos from their seat, pay via UPI, and collect
              pre-packed orders when their live token turns ready.
            </p>

            <Suspense fallback={<ScreenPickerSkeleton />}>
              <DynamicLobbyPicker />
            </Suspense>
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

        <HowItWorksShowcase />
      </main>

      <footer className="w-full px-4 pb-4">
        <div className="glass-chrome mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 rounded-[20px] border border-white/10 px-5 py-4 text-xs text-muted shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)]">
          <p>
            <TheatreNameText />
          </p>
          <div className="flex flex-wrap gap-4">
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

"use client";

import * as React from "react";
import type { ScreenInfo } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";

export default function AdminScreensPage() {
  const [screens, setScreens] = React.useState<ScreenInfo[]>([]);
  const [savedScreen, setSavedScreen] = React.useState<number | null>(null);

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/screens", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { screens: ScreenInfo[] };
        setScreens(data.screens ?? []);
      }
    })();
  }, []);

  const updateScreenField = async (
    screenNumber: number,
    patch: Partial<
      Pick<ScreenInfo, "movieName" | "showTime" | "intervalInMinutes" | "orderingOpen">
    >
  ) => {
    setScreens((curr) =>
      curr.map((s) =>
        s.screenNumber === screenNumber ? { ...s, ...patch } : s
      )
    );

    const res = await fetch("/api/screens", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ screenNumber, ...patch }),
    });
    if (res.ok) {
      setSavedScreen(screenNumber);
      setTimeout(() => setSavedScreen(null), 1500);
    }
  };

  return (
    <AdminShell active="screens">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Screens &amp; Showtimes</h1>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {screens.map((screen) => (
          <section
            key={screen.screenNumber}
            className="rounded-xl border border-line bg-surface p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-gold">
                Screen {screen.screenNumber}
              </h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <span>{screen.orderingOpen ? "Ordering open" : "Closed"}</span>
                <input
                  type="checkbox"
                  checked={screen.orderingOpen}
                  onChange={(e) =>
                    updateScreenField(screen.screenNumber, {
                      orderingOpen: e.target.checked,
                    })
                  }
                  className="h-5 w-5 accent-gold"
                />
              </label>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <label className="block">
                Movie name
                <input
                  value={screen.movieName}
                  onChange={(e) =>
                    updateScreenField(screen.screenNumber, {
                      movieName: e.target.value,
                    })
                  }
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  Showtime
                  <input
                    value={screen.showTime}
                    onChange={(e) =>
                      updateScreenField(screen.screenNumber, {
                        showTime: e.target.value,
                      })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>

                <label className="block">
                  Interval in (min)
                  <input
                    type="number"
                    min={0}
                    value={screen.intervalInMinutes}
                    onChange={(e) =>
                      updateScreenField(screen.screenNumber, {
                        intervalInMinutes: Number.parseInt(e.target.value || "0", 10),
                      })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>
              </div>
            </div>

            {savedScreen === screen.screenNumber && (
              <p className="mt-3 text-xs font-semibold text-ok">Saved</p>
            )}
          </section>
        ))}
      </div>
    </AdminShell>
  );
}

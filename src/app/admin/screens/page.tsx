"use client";

import * as React from "react";
import type { ScreenInfo } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "@/components/base/toast/toast";
import { Switch } from "@/components/base/switch/switch";

export default function AdminScreensPage() {
  const [screens, setScreens] = React.useState<ScreenInfo[]>([]);
  const [savedScreen, setSavedScreen] = React.useState<number | null>(null);
  const [showAdd, setShowAdd] = React.useState(false);
  const [newMovie, setNewMovie] = React.useState("");
  const [newShowTime, setNewShowTime] = React.useState("7:30 PM");
  const [newIntervalTime, setNewIntervalTime] = React.useState("8:30 PM");
  const [addError, setAddError] = React.useState<string | null>(null);
  const [adding, setAdding] = React.useState(false);

  const loadScreens = React.useCallback(async () => {
    const res = await fetch("/api/screens", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { screens: ScreenInfo[] };
      setScreens(data.screens ?? []);
    }
  }, []);

  React.useEffect(() => {
    void loadScreens();
    const timer = setInterval(() => void loadScreens(), 30000);
    return () => clearInterval(timer);
  }, [loadScreens]);

  const updateScreenField = async (
    screenNumber: number,
    patch: Partial<
      Pick<
        ScreenInfo,
        | "movieName"
        | "showTime"
        | "intervalTime"
        | "autoSchedule"
        | "intervalInMinutes"
        | "orderingOpen"
      >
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
      const data = (await res.json()) as { screen: ScreenInfo };
      setScreens((curr) =>
        curr.map((s) =>
          s.screenNumber === screenNumber ? data.screen : s
        )
      );
      setSavedScreen(screenNumber);
      setTimeout(() => setSavedScreen(null), 1500);
    }
  };

  const handleAddScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMovie.trim() || adding) return;
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch("/api/screens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieName: newMovie.trim(),
          showTime: newShowTime.trim(),
          intervalTime: newIntervalTime.trim(),
          autoSchedule: true,
        }),
      });
      const data = (await res.json()) as {
        screen?: ScreenInfo;
        error?: string;
      };
      if (!res.ok || !data.screen) {
        setAddError(data.error ?? "Could not add screen.");
        return;
      }
      setScreens((curr) => [...curr, data.screen!]);
      setNewMovie("");
      setShowAdd(false);
      toast.success(`Screen ${data.screen.screenNumber} added`);
    } finally {
      setAdding(false);
    }
  };

  return (
    <AdminShell active="screens">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold">
              Screens &amp; Showtimes ({screens.length})
            </h1>
            <span className="rounded-full border border-line bg-surface px-3.5 py-1 text-xs font-semibold text-muted">
              Auto-closes 15m before interval starts
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className={[
              "min-h-[44px] rounded-full px-4 text-sm font-bold cursor-pointer transition-colors",
              showAdd
                ? "border border-line bg-surface text-ink"
                : "bg-gold text-bg",
            ].join(" ")}
          >
            {showAdd ? "Close" : "+ Add screen"}
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddScreen}
            className="grid gap-3 rounded-2xl border border-gold/40 bg-surface p-4 text-sm sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto] lg:items-end"
          >
            <label className="block">
              Movie name
              <input
                required
                value={newMovie}
                onChange={(e) => setNewMovie(e.target.value)}
                placeholder="e.g. Devara"
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              />
            </label>
            <label className="block">
              Showtime
              <input
                required
                value={newShowTime}
                onChange={(e) => setNewShowTime(e.target.value)}
                placeholder="e.g. 7:30 PM"
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              />
            </label>
            <label className="block">
              Interval time
              <input
                required
                value={newIntervalTime}
                onChange={(e) => setNewIntervalTime(e.target.value)}
                placeholder="e.g. 8:30 PM"
                className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
              />
            </label>
            <button
              type="submit"
              disabled={adding}
              className="h-11 rounded-lg bg-gold px-5 font-bold text-bg cursor-pointer disabled:opacity-50"
            >
              {adding ? "Adding..." : `Add Screen ${screens.length + 1}`}
            </button>
            {addError && (
              <p className="col-span-full text-xs font-semibold text-danger">
                {addError}
              </p>
            )}
          </form>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          {screens.map((screen) => {
            const isAuto = screen.autoSchedule !== false;
            return (
              <section
                key={screen.screenNumber}
                className="rounded-xl border border-line bg-surface p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-2xl font-bold text-gold">
                      Screen {screen.screenNumber}
                    </h2>
                    <span
                      className={[
                        "rounded-full px-2.5 py-0.5 text-xs font-bold",
                        screen.orderingOpen
                          ? "bg-ok/20 text-ok"
                          : "bg-danger/20 text-danger",
                      ].join(" ")}
                    >
                      {screen.orderingOpen ? "Ordering open" : "Closed"}
                    </span>
                  </div>

                  <Switch
                    size="sm"
                    isSelected={isAuto}
                    onChange={(val) =>
                      updateScreenField(screen.screenNumber, {
                        autoSchedule: val,
                      })
                    }
                  >
                    Auto-schedule
                  </Switch>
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
                        placeholder="e.g. 6:15 PM"
                        onChange={(e) =>
                          updateScreenField(screen.screenNumber, {
                            showTime: e.target.value,
                          })
                        }
                        className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                      />
                    </label>

                    <label className="block">
                      Interval time
                      <input
                        value={screen.intervalTime ?? ""}
                        placeholder="e.g. 7:15 PM"
                        onChange={(e) =>
                          updateScreenField(screen.screenNumber, {
                            intervalTime: e.target.value,
                          })
                        }
                        className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                      />
                    </label>
                  </div>

                  {isAuto ? (
                    <p className="rounded-lg border border-line/70 bg-bg/60 px-3 py-2 text-xs text-muted">
                      {screen.orderingOpen
                        ? `Interval in ${screen.intervalInMinutes} min · Ordering closes automatically 15 min before ${screen.intervalTime || "interval"}.`
                        : `Within 15 min of ${screen.intervalTime || "interval"} (or interval passed) · Closed for kitchen packing.`}
                    </p>
                  ) : (
                    <div className="flex items-center justify-between rounded-lg border border-line/70 bg-bg/60 px-3 py-2.5 text-xs font-semibold text-ink">
                      <span>Manual override: Ordering open</span>
                      <Switch
                        size="md"
                        isSelected={screen.orderingOpen}
                        onChange={(val) =>
                          updateScreenField(screen.screenNumber, {
                            orderingOpen: val,
                          })
                        }
                        aria-label={`Manual override ordering for Screen ${screen.screenNumber}`}
                      />
                    </div>
                  )}
                </div>

                {savedScreen === screen.screenNumber && (
                  <p className="mt-3 text-xs font-semibold text-ok">Saved</p>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </AdminShell>
  );
}

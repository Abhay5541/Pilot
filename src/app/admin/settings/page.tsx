"use client";

import * as React from "react";
import type { TheatreSettings } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "@/components/base/toast/toast";
import { Switch } from "@/components/base/switch/switch";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Button } from "@/components/Button";

export default function AdminSettingsPage() {
  const [settings, setSettings] = React.useState<TheatreSettings | null>(null);
  const [taxPct, setTaxPct] = React.useState("5");
  const [platformFeeRupees, setPlatformFeeRupees] = React.useState("5");
  const [cutoffMin, setCutoffMin] = React.useState("15");
  const [lowStockThreshold, setLowStockThreshold] = React.useState("5");
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadSettings = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) {
        setError("Could not load settings. Please retry.");
        return;
      }
      const data = (await res.json()) as { settings: TheatreSettings };
      setSettings(data.settings);
      setTaxPct(String(Math.round(data.settings.taxRate * 100)));
      setPlatformFeeRupees(
        String(Math.round((data.settings.platformFeePaise ?? 500) / 100))
      );
      setCutoffMin(String(data.settings.cutoffBeforeIntervalMinutes));
      setLowStockThreshold(String(data.settings.lowStockThreshold ?? 5));
    } catch {
      setError("Network error while loading settings. Please retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || saving) return;
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: settings.name,
          tagline: settings.tagline,
          gstNumber: settings.gstNumber,
          taxRate: Number.parseFloat(taxPct || "5") / 100,
          platformFeePaise: Math.round(
            Number.parseFloat(platformFeeRupees || "0") * 100
          ),
          supportPhone: settings.supportPhone,
          ebillFooterNote: settings.ebillFooterNote,
          cutoffBeforeIntervalMinutes: Number.parseInt(cutoffMin || "15", 10),
          lowStockThreshold: Math.max(
            1,
            Math.min(50, Number.parseInt(lowStockThreshold || "5", 10) || 5)
          ),
          pauseAllOrdering: settings.pauseAllOrdering,
          screenCount: settings.screenCount,
          screenTokenPrefixes: settings.screenTokenPrefixes,
          staffPin: settings.staffPin,
        }),
      });
      const data = (await res.json()) as {
        settings?: TheatreSettings;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        const msg = data.error ?? "Could not save settings.";
        setError(msg);
        toast.error("Could not save settings", { description: msg });
        return;
      }
      setSettings(data.settings);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("theatre-settings-updated", { detail: data.settings })
        );
      }
      setSaved(true);
      toast.success("Settings saved");
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell active="settings">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">Settings</h1>
            <p className="mt-0.5 text-xs text-muted">
              Theatre-wide billing, ordering cutoff, counter pickup, and staff
              access rules.
            </p>
          </div>
          <Button
            type="submit"
            size="compact"
            disabled={!settings}
            actionState={saving ? "loading" : saved ? "success" : "idle"}
            loadingLabel="Saving..."
            successLabel="Saved"
            className="rounded-full px-6"
          >
            Save changes
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger/15 px-4 py-3 text-sm text-ink"
          >
            {error}
          </div>
        )}

        {!settings && loading ? (
          <div role="status" aria-busy="true" aria-label="Loading settings" className="grid gap-6 lg:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="space-y-3.5 rounded-2xl border border-white/[0.07] bg-surface p-5"
              >
                <Skeleton shape="text" className="h-6 w-40" />
                <Skeleton shape="rect" className="h-11 w-full" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton shape="rect" className="h-11 w-full" />
                  <Skeleton shape="rect" className="h-11 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : !settings ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-white/[0.07] bg-surface p-5 text-sm text-muted">
            <p>Unable to load theatre settings right now.</p>
            <button
              type="button"
              onClick={() => void loadSettings()}
              className="min-h-[44px] rounded-full bg-gold px-5 py-2 text-sm font-bold text-bg transition-transform active:scale-[0.97] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* 1. Theatre & Billing */}
            <section className="space-y-3.5 rounded-2xl border border-white/[0.07] bg-surface p-5">
              <h2 className="font-display text-xl font-bold text-gold">
                Theatre &amp; Billing
              </h2>
              <label className="block text-sm">
                Theatre name
                <input
                  required
                  value={settings.name}
                  onChange={(e) =>
                    setSettings({ ...settings, name: e.target.value })
                  }
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  Tax rate (%)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={taxPct}
                    onChange={(e) =>
                      setTaxPct(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                  />
                </label>
                <label className="block text-sm">
                  Platform fee (₹)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={platformFeeRupees}
                    onChange={(e) =>
                      setPlatformFeeRupees(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  GST number
                  <input
                    value={settings.gstNumber}
                    onChange={(e) =>
                      setSettings({ ...settings, gstNumber: e.target.value })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base uppercase text-ink outline-none focus:border-gold sm:text-sm"
                  />
                </label>
                <label className="block text-sm">
                  Support phone
                  <input
                    type="tel"
                    value={settings.supportPhone}
                    onChange={(e) =>
                      setSettings({ ...settings, supportPhone: e.target.value })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                  />
                </label>
              </div>
            </section>

            {/* 2. Ordering Cutoff & Checkout */}
            <section className="space-y-3.5 rounded-2xl border border-white/[0.07] bg-surface p-5">
              <h2 className="font-display text-xl font-bold text-gold">
                Ordering Cutoff &amp; Checkout
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  Close before interval (min)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={cutoffMin}
                    onChange={(e) =>
                      setCutoffMin(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                  />
                </label>

                <label className="block text-sm">
                  Low stock alert threshold
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={lowStockThreshold}
                    onChange={(e) =>
                      setLowStockThreshold(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    placeholder="5"
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                  />
                  <span className="mt-1 block text-[11px] text-muted">
                    Alert kitchen &amp; admin when stock is at or below this count (1–50).
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-bg/60 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Pause all ordering
                  </p>
                  <p className="text-xs text-muted">
                    Emergency switch to halt orders across every screen
                    immediately.
                  </p>
                </div>
                <Switch
                  size="md"
                  isSelected={settings.pauseAllOrdering}
                  onChange={(val) =>
                    setSettings({
                      ...settings,
                      pauseAllOrdering: val,
                    })
                  }
                  aria-label="Pause all ordering"
                />
              </div>
            </section>

            {/* 3. Screens & Token Prefixes */}
            <section className="space-y-3.5 rounded-2xl border border-white/[0.07] bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-gold">
                    Screens &amp; Token Prefixes
                  </h2>
                  <p className="text-xs text-muted">
                    Adjust total auditoriums and assign a token letter per
                    screen.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease number of screens"
                    disabled={settings.screenCount <= 1}
                    onClick={() =>
                      setSettings({
                        ...settings,
                        screenCount: Math.max(1, settings.screenCount - 1),
                      })
                    }
                    className="grid h-10 w-10 place-items-center rounded-full border border-line bg-bg text-lg font-bold text-ink transition-transform active:scale-[0.94] disabled:opacity-35 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="min-w-[80px] text-center text-sm font-bold tabular-nums text-ink">
                    {settings.screenCount}{" "}
                    {settings.screenCount === 1 ? "screen" : "screens"}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase number of screens"
                    disabled={settings.screenCount >= 20}
                    onClick={() => {
                      const nextCount = Math.min(20, settings.screenCount + 1);
                      const nextPrefixes = { ...settings.screenTokenPrefixes };
                      if (!nextPrefixes[nextCount]) {
                        nextPrefixes[nextCount] =
                          nextCount <= 26
                            ? String.fromCharCode(64 + nextCount)
                            : `S${nextCount}`;
                      }
                      setSettings({
                        ...settings,
                        screenCount: nextCount,
                        screenTokenPrefixes: nextPrefixes,
                      });
                    }}
                    className="grid h-10 w-10 place-items-center rounded-full bg-gold text-lg font-bold text-bg transition-transform active:scale-[0.94] disabled:opacity-35 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {Array.from(
                  { length: settings.screenCount },
                  (_, idx) => idx + 1
                ).map((screenNum) => {
                  const fallback =
                    screenNum <= 26
                      ? String.fromCharCode(64 + screenNum)
                      : `S${screenNum}`;
                  const val =
                    settings.screenTokenPrefixes?.[screenNum] ?? fallback;
                  return (
                    <label
                      key={screenNum}
                      className="flex items-center justify-between gap-2 rounded-xl bg-bg/60 px-3 py-2 text-xs font-semibold text-ink"
                    >
                      <span>Screen {screenNum}</span>
                      <input
                        maxLength={3}
                        aria-label={`Screen ${screenNum} token prefix`}
                        value={val}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            screenTokenPrefixes: {
                              ...settings.screenTokenPrefixes,
                              [screenNum]: e.target.value.toUpperCase(),
                            },
                          })
                        }
                        className="h-8 w-14 rounded-lg border border-line bg-surface px-2 text-center text-sm font-bold uppercase text-gold outline-none focus:border-gold"
                      />
                    </label>
                  );
                })}
              </div>
            </section>

            {/* 4. Staff & Security */}
            <section className="space-y-3.5 rounded-2xl border border-white/[0.07] bg-surface p-5">
              <h2 className="font-display text-xl font-bold text-gold">
                Staff Access
              </h2>
              <label className="block text-sm">
                Kitchen staff 4-digit PIN
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  value={settings.staffPin}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      staffPin: e.target.value.replace(/[^0-9]/g, "").slice(0, 4),
                    })
                  }
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base tracking-[0.3em] text-ink outline-none focus:border-gold sm:text-sm"
                />
              </label>
              <p className="text-xs text-muted">
                Used by kitchen staff to unlock the live orders board on the
                counter tablet.
              </p>
            </section>
          </div>
        )}
      </form>
    </AdminShell>
  );
}

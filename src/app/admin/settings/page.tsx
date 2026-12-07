"use client";

import * as React from "react";
import type { TheatreSettings } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "@/components/base/toast/toast";
import { Switch } from "@/components/base/switch/switch";

export default function AdminSettingsPage() {
  const [settings, setSettings] = React.useState<TheatreSettings | null>(null);
  const [taxPct, setTaxPct] = React.useState("5");
  const [cutoffMin, setCutoffMin] = React.useState("15");
  const [holdMin, setHoldMin] = React.useState("5");
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    void (async () => {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { settings: TheatreSettings };
        setSettings(data.settings);
        setTaxPct(String(Math.round(data.settings.taxRate * 100)));
        setCutoffMin(String(data.settings.cutoffBeforeIntervalMinutes));
        setHoldMin(String(data.settings.paymentHoldMinutes));
      }
    })();
  }, []);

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
          supportPhone: settings.supportPhone,
          ebillFooterNote: settings.ebillFooterNote,
          cutoffBeforeIntervalMinutes: Number.parseInt(cutoffMin || "15", 10),
          paymentHoldMinutes: Number.parseInt(holdMin || "5", 10),
          pauseAllOrdering: settings.pauseAllOrdering,
          pickupCounterLabel: settings.pickupCounterLabel,
          tokenPrefix: settings.tokenPrefix,
          uncollectedHoldWindow: settings.uncollectedHoldWindow,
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
          <button
            type="submit"
            disabled={saving || !settings}
            className="min-h-[44px] rounded-full bg-gold px-6 py-2 text-sm font-bold text-bg cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving..." : saved ? "Saved ✓" : "Save changes"}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger/15 px-4 py-3 text-sm text-ink"
          >
            {error}
          </div>
        )}

        {!settings ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-2xl bg-surface"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {/* 1. Theatre & Billing */}
            <section className="space-y-3.5 rounded-2xl border border-line bg-surface p-5">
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
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                />
              </label>
              <label className="block text-sm">
                Tagline
                <input
                  value={settings.tagline}
                  onChange={(e) =>
                    setSettings({ ...settings, tagline: e.target.value })
                  }
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  GST number
                  <input
                    value={settings.gstNumber}
                    onChange={(e) =>
                      setSettings({ ...settings, gstNumber: e.target.value })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 uppercase text-ink outline-none focus:border-gold"
                  />
                </label>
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
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  Support phone
                  <input
                    type="tel"
                    value={settings.supportPhone}
                    onChange={(e) =>
                      setSettings({ ...settings, supportPhone: e.target.value })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>
                <label className="block text-sm">
                  E-bill footer note
                  <input
                    value={settings.ebillFooterNote}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        ebillFooterNote: e.target.value,
                      })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>
              </div>
            </section>

            {/* 2. Ordering Cutoff & Checkout */}
            <section className="space-y-3.5 rounded-2xl border border-line bg-surface p-5">
              <h2 className="font-display text-xl font-bold text-gold">
                Ordering Cutoff &amp; Checkout
              </h2>
              <div className="grid grid-cols-2 gap-3">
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
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>
                <label className="block text-sm">
                  UPI hold timer (min)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={holdMin}
                    onChange={(e) =>
                      setHoldMin(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-bg/60 p-3.5">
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

            {/* 3. Pickup Counter & Tokens */}
            <section className="space-y-3.5 rounded-2xl border border-line bg-surface p-5">
              <h2 className="font-display text-xl font-bold text-gold">
                Pickup Counter &amp; Tokens
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  Pickup counter label
                  <input
                    value={settings.pickupCounterLabel}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        pickupCounterLabel: e.target.value,
                      })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                  />
                </label>
                <label className="block text-sm">
                  Token prefix
                  <input
                    maxLength={3}
                    value={settings.tokenPrefix}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        tokenPrefix: e.target.value.toUpperCase(),
                      })
                    }
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 uppercase text-ink outline-none focus:border-gold"
                  />
                </label>
              </div>
              <label className="block text-sm">
                Hold uncollected orders until
                <input
                  value={settings.uncollectedHoldWindow}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      uncollectedHoldWindow: e.target.value,
                    })
                  }
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
                />
              </label>
            </section>

            {/* 4. Staff & Security */}
            <section className="space-y-3.5 rounded-2xl border border-line bg-surface p-5">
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
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 tracking-[0.3em] text-ink outline-none focus:border-gold"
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

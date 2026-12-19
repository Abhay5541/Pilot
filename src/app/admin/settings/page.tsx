"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Order, TheatreSettings } from "@/lib/types";
import { AdminShell } from "@/components/AdminShell";
import { PrintableBill } from "@/components/PrintableBill";
import { toast } from "@/components/base/toast/toast";
import { Switch } from "@/components/base/switch/switch";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Button } from "@/components/Button";

const SAMPLE_PREVIEW_ORDER: Order = {
  id: "ord_sample_01",
  token: "A-042",
  theatreSlug: "grand-cinema",
  theatreName: "GRAND CINEMA",
  pickupTiming: "during_interval",
  screenNumber: 2,
  movieName: "Kalki 2898 AD",
  seatNumber: "J-12",
  customerName: "Jaggan",
  phone: "+91 XXXXX XXXXX",
  items: [
    {
      itemId: "sample-1",
      name: "Caramel Popcorn (L)",
      quantity: 1,
      unitPricePaise: 24000,
      lineTotalPaise: 24000,
    },
    {
      itemId: "sample-2",
      name: "Masala Soda",
      quantity: 2,
      unitPricePaise: 9000,
      lineTotalPaise: 18000,
    },
  ],
  subtotalPaise: 42000,
  taxPaise: 2100,
  platformFeePaise: 840,
  totalPaise: 44940,
  status: "ready",
  upiRef: "435281902341",
  createdAt: "2026-12-18T08:00:00.000Z",
  updatedAt: "2026-12-18T08:05:00.000Z",
};

export default function AdminSettingsPage() {
  const prefersReducedMotion = useReducedMotion();
  const [settings, setSettings] = React.useState<TheatreSettings | null>(null);
  const [taxPct, setTaxPct] = React.useState("5");
  const [platformFeePct, setPlatformFeePct] = React.useState("2");
  const [openBeforeMin, setOpenBeforeMin] = React.useState("10");
  const [cutoffMin, setCutoffMin] = React.useState("15");
  const [lowStockThreshold, setLowStockThreshold] = React.useState("5");
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetPassword, setResetPassword] = React.useState("");
  const [resetting, setResetting] = React.useState(false);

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
      setPlatformFeePct(
        String(Number(((data.settings.platformFeeRate ?? 0.02) * 100).toFixed(2)))
      );
      setOpenBeforeMin(String(data.settings.openBeforeShowMinutes ?? 10));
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
          ownerName: settings.ownerName,
          theatreAddress: settings.theatreAddress,
          tagline: settings.tagline,
          gstNumber: settings.gstNumber,
          fssaiNumber: settings.fssaiNumber,
          taxRate: Number.parseFloat(taxPct || "5") / 100,
          platformFeeRate: Math.max(
            0,
            Math.min(0.5, Number.parseFloat(platformFeePct || "0") / 100)
          ),
          supportPhone: settings.supportPhone,
          ebillFooterNote: settings.ebillFooterNote,
          openBeforeShowMinutes: Math.max(
            0,
            Math.min(180, Number.parseInt(openBeforeMin || "10", 10) || 0)
          ),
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
                className="space-y-3.5 rounded-3xl border border-border-button-default bg-background-secondary-default p-5"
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
          <div className="flex flex-col items-start gap-3 rounded-3xl border border-border-button-default bg-background-secondary-default p-5 text-sm text-muted">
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
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            {/* 1. Theatre & Billing */}
            <section className="space-y-3.5 rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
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
              <label className="block text-sm">
                Owner / legal entity name
                <input
                  value={settings.ownerName}
                  onChange={(e) =>
                    setSettings({ ...settings, ownerName: e.target.value })
                  }
                  placeholder="e.g. Grand Multiplex Pvt. Ltd."
                  className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                />
              </label>
              <label className="block text-sm">
                Theatre address (printed on bill)
                <input
                  value={settings.theatreAddress}
                  onChange={(e) =>
                    setSettings({ ...settings, theatreAddress: e.target.value })
                  }
                  placeholder="e.g. #42 MG Road, Bengaluru - 560001"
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
                  Platform fee (%)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={platformFeePct}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                      const parts = cleaned.split(".");
                      setPlatformFeePct(
                        parts.length > 2
                          ? `${parts[0]}.${parts.slice(1).join("")}`
                          : cleaned
                      );
                    }}
                    placeholder="2"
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
                  FSSAI license (optional)
                  <input
                    value={settings.fssaiNumber}
                    onChange={(e) =>
                      setSettings({ ...settings, fssaiNumber: e.target.value })
                    }
                    placeholder="e.g. 11223344000123"
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                  />
                </label>
              </div>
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
            </section>

            {/* Live Thermal Bill Preview */}
            <section className="space-y-3 rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-gold">
                    Live Thermal Bill Preview
                  </h2>
                  <p className="text-xs text-muted">
                    80mm bag-tag &amp; GST receipt — updates as you edit.
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-bg/70 p-4">
                <PrintableBill
                  preview
                  order={{
                    ...SAMPLE_PREVIEW_ORDER,
                    taxPaise: Math.round(
                      SAMPLE_PREVIEW_ORDER.subtotalPaise *
                        ((Number.parseFloat(taxPct || "0") || 0) / 100)
                    ),
                    platformFeePaise: Math.round(
                      SAMPLE_PREVIEW_ORDER.subtotalPaise *
                        ((Number.parseFloat(platformFeePct || "0") || 0) / 100)
                    ),
                    totalPaise:
                      SAMPLE_PREVIEW_ORDER.subtotalPaise +
                      Math.round(
                        SAMPLE_PREVIEW_ORDER.subtotalPaise *
                          ((Number.parseFloat(taxPct || "0") || 0) / 100)
                      ) +
                      Math.round(
                        SAMPLE_PREVIEW_ORDER.subtotalPaise *
                          ((Number.parseFloat(platformFeePct || "0") || 0) / 100)
                      ),
                  }}
                  settings={{
                    ...settings,
                    taxRate: (Number.parseFloat(taxPct || "0") || 0) / 100,
                    platformFeeRate:
                      (Number.parseFloat(platformFeePct || "0") || 0) / 100,
                  }}
                />
              </div>
            </section>

            {/* 2. Ordering Cutoff & Checkout */}
            <section className="space-y-3.5 rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
              <h2 className="font-display text-xl font-bold text-gold">
                Ordering Cutoff &amp; Checkout
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  Open before show (min)
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={openBeforeMin}
                    onChange={(e) =>
                      setOpenBeforeMin(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    placeholder="10"
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-ink outline-none focus:border-gold sm:text-sm"
                  />
                  <span className="mt-1 block text-[11px] text-muted">
                    Start accepting snack orders this many minutes before showtime.
                  </span>
                </label>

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
                  <span className="mt-1 block text-[11px] text-muted">
                    Stop accepting snack orders this many minutes before the interval.
                  </span>
                </label>

                <label className="block text-sm sm:col-span-2">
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
            <section className="space-y-3.5 rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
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
            <section className="space-y-3.5 rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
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

            {/* 5. Launch Hygiene */}
            <section className="space-y-3 rounded-2xl border border-danger/35 bg-danger/5 p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-danger">
                    Launch Hygiene · Clear Test Orders
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Wipe all demo/test orders before going live so Owner revenue
                    and Kitchen counters start cleanly at ₹0. Menu items,
                    categories, screens, and settings stay intact.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setResetPassword("");
                    setResetOpen(true);
                  }}
                  className="min-h-[44px] shrink-0 rounded-full border border-danger/50 bg-danger/10 px-5 text-xs font-bold text-danger transition-colors hover:bg-danger/20 active:scale-[0.97] cursor-pointer"
                >
                  Clear test orders
                </button>
              </div>
            </section>
          </div>
        )}
      </form>

      <Dialog.Root
        open={resetOpen}
        onOpenChange={(open) => {
          if (!open && !resetting) setResetOpen(false);
        }}
      >
        <AnimatePresence>
          {resetOpen && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 pointer-events-none">
                <Dialog.Content asChild>
                  <motion.form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!resetPassword || resetting) return;
                      setResetting(true);
                      try {
                        const res = await fetch("/api/admin/reset-orders", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ password: resetPassword }),
                        });
                        if (res.ok) {
                          const data = (await res.json()) as {
                            deletedOrders?: number;
                          };
                          toast.success(
                            `Cleared ${data.deletedOrders ?? 0} orders`
                          );
                          setResetOpen(false);
                        } else {
                          const err = (await res
                            .json()
                            .catch(() => ({}))) as { error?: string };
                          toast.error(err.error ?? "Could not clear orders");
                        }
                      } catch {
                        toast.error("Network error while clearing orders");
                      } finally {
                        setResetting(false);
                      }
                    }}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, y: 28 }
                    }
                    transition={{ type: "spring", bounce: 0, duration: 0.24 }}
                    className="glass-chrome pointer-events-auto w-full max-w-md space-y-3 rounded-t-[24px] rounded-b-none border border-danger/35 p-5 shadow-2xl outline-none sm:rounded-[22px]"
                  >
                    <Dialog.Title className="font-display text-xl font-bold text-danger">
                      Confirm Clear All Orders
                    </Dialog.Title>
                    <p className="text-xs leading-relaxed text-muted">
                      This permanently deletes all existing orders and line
                      items. Enter your admin password to continue.
                    </p>
                    <label className="block text-xs font-semibold text-muted">
                      Admin password
                      <input
                        type="password"
                        required
                        autoFocus
                        value={resetPassword}
                        onChange={(e) => setResetPassword(e.target.value)}
                        placeholder="Enter admin password"
                        className="mt-1 h-11 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-danger"
                      />
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          disabled={resetting}
                          className="min-h-[44px] rounded-full border border-line px-4 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                      </Dialog.Close>
                      <button
                        type="submit"
                        disabled={resetting || !resetPassword}
                        className="min-h-[44px] rounded-full bg-danger px-5 text-xs font-bold text-ink disabled:opacity-60 cursor-pointer"
                      >
                        {resetting ? "Clearing..." : "Clear all orders"}
                      </button>
                    </div>
                  </motion.form>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </AdminShell>
  );
}

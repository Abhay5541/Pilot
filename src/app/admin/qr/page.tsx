"use client";

import * as React from "react";
import * as Select from "@radix-ui/react-select";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import QRCode from "qrcode";
import { AdminShell } from "@/components/AdminShell";
import { useTheatreName } from "@/components/CartContext";
import { THEATRE_CONFIG } from "@/lib/types";
import type { ScreenInfo } from "@/lib/types";

export default function AdminQrPage() {
  const prefersReducedMotion = useReducedMotion();
  const theatreName = useTheatreName();
  const [theatreSlug, setTheatreSlug] = React.useState<string>(
    THEATRE_CONFIG.slug
  );
  const [screens, setScreens] = React.useState<number[]>([1, 2, 3]);
  const [screenNumber, setScreenNumber] = React.useState("lobby");
  const [headline, setHeadline] = React.useState(
    "Scan. Order. Skip the queue."
  );
  const [svgMarkup, setSvgMarkup] = React.useState("");
  const [origin, setOrigin] = React.useState("https://theatresnacks.app");
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
    void (async () => {
      try {
        const [screensRes, settingsRes] = await Promise.all([
          fetch("/api/screens", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
        ]);
        if (screensRes.ok) {
          const data = (await screensRes.json()) as { screens: ScreenInfo[] };
          const nums = (data.screens ?? []).map((s) => s.screenNumber);
          if (nums.length > 0) setScreens(nums);
        }
        if (settingsRes.ok) {
          const sData = (await settingsRes.json()) as {
            settings?: { slug?: string };
          };
          if (sData.settings?.slug) setTheatreSlug(sData.settings.slug);
        }
      } catch {
        // Ignore transient network errors on initial QR metadata load
      }
    })();
  }, []);

  const isLobby = screenNumber === "lobby";
  const targetPath = isLobby ? "/" : `/t/${theatreSlug}/s/${screenNumber}`;
  const fullUrl = `${origin}${targetPath}`;

  React.useEffect(() => {
    let cancelled = false;
    void QRCode.toString(fullUrl, {
      type: "svg",
      margin: 1,
      color: {
        dark: "#050606",
        light: "#FFFFFF",
      },
    }).then((svg) => {
      if (!cancelled) setSvgMarkup(svg);
    });
    return () => {
      cancelled = true;
    };
  }, [fullUrl]);

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = isLobby ? "lobby-qr.svg" : `screen-${screenNumber}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <AdminShell active="qr">
      <h1 className="font-display text-3xl font-bold print:hidden">QR codes</h1>
      <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:items-start print:mt-0 print:block">
        <section className="rounded-3xl border border-border-button-default bg-background-secondary-default p-5 print:hidden">
          <div>
            <label
              htmlFor="qr-screen-select"
              className="block text-sm font-medium text-ink"
            >
              QR destination
            </label>
            <Select.Root value={screenNumber} onValueChange={setScreenNumber}>
              <Select.Trigger
                id="qr-screen-select"
                aria-label="Screen number"
                className="mt-2 flex h-11 w-full items-center justify-between rounded-lg border border-line bg-bg px-3 text-sm font-semibold text-ink outline-none transition-colors hover:border-gold/60 focus:border-gold cursor-pointer"
              >
                <Select.Value />
                <Select.Icon className="text-muted">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    aria-hidden="true"
                  >
                    <path
                      d="m6 9 6 6 6-6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Select.Icon>
              </Select.Trigger>

              <Select.Portal>
                <Select.Content position="popper" sideOffset={6} asChild>
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.16, ease: "easeOut" }
                    }
                    className="glass-chrome z-50 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[12px] border border-line p-1.5 shadow-2xl"
                  >
                    <Select.Viewport className="space-y-1">
                      <Select.Item
                        value="lobby"
                        className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-[8px] px-3 text-sm font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
                      >
                        <Select.ItemText>Lobby / Entrance (All Screens)</Select.ItemText>
                        <Select.ItemIndicator className="text-gold">
                          ✓
                        </Select.ItemIndicator>
                      </Select.Item>
                      {screens.map((num) => (
                        <Select.Item
                          key={num}
                          value={String(num)}
                          className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-[8px] px-3 text-sm font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
                        >
                          <Select.ItemText>Screen {num}</Select.ItemText>
                          <Select.ItemIndicator className="text-gold">
                            ✓
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </motion.div>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </div>
          <label className="mt-4 block text-sm">
            Poster headline
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
            />
          </label>
          <div className="mt-4 rounded-xl border border-line/70 bg-bg/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Scannable URL
            </p>
            <code className="mt-1 block break-all text-xs text-gold">
              {fullUrl}
            </code>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              onClick={downloadSvg}
              className="min-h-[44px] flex-1 rounded-full bg-gold px-4 py-2 text-sm font-bold text-bg transition-transform active:scale-[0.97] cursor-pointer sm:flex-none"
            >
              Download SVG
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-bg/60 px-4 py-2 text-sm font-semibold text-ink transition-transform hover:border-white/25 active:scale-[0.97] cursor-pointer"
            >
              <AnimatePresence mode="wait" initial={false}>
                {copied ? (
                  <motion.span
                    key="copied"
                    initial={prefersReducedMotion ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={prefersReducedMotion ? undefined : { scale: 0.7, opacity: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: "spring", bounce: 0, duration: 0.2 }
                    }
                    className="inline-flex items-center gap-1.5 text-ok"
                  >
                    <RiCheckLine className="size-4" aria-hidden="true" />
                    Copied
                  </motion.span>
                ) : (
                  <motion.span
                    key="copy"
                    initial={prefersReducedMotion ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={prefersReducedMotion ? undefined : { scale: 0.7, opacity: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: "spring", bounce: 0, duration: 0.2 }
                    }
                    className="inline-flex items-center gap-1.5"
                  >
                    <RiFileCopyLine className="size-4" aria-hidden="true" />
                    Copy link
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] rounded-full border border-line bg-bg/60 px-4 py-2 text-sm font-semibold text-ink transition-transform hover:border-white/25 active:scale-[0.97] cursor-pointer"
            >
              Print / PDF
            </button>
          </div>
        </section>

        <section className="flex flex-col items-center rounded-3xl border border-gold/30 bg-surface p-6 text-center text-ink shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)] print:border-0 print:bg-ink print:text-bg print:shadow-none">
          <div className="flex w-full max-w-xs flex-col items-center rounded-2xl border border-white/10 bg-bg/70 p-6 print:border-0 print:bg-transparent">
            <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold">
              {isLobby
                ? `${theatreName} · Lobby & Entrance`
                : `${theatreName} · Screen ${screenNumber}`}
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold uppercase leading-none">
              {headline}
            </h2>
            <p className="mt-1.5 text-[11px] font-medium text-muted">
              {isLobby
                ? "Scan in the lobby · Pick your screen & skip the queue"
                : "Scan from your seat · Collect at interval"}
            </p>
            <div
              aria-label={
                isLobby
                  ? "Scannable QR code for Lobby and Entrance"
                  : `Scannable QR code for Screen ${screenNumber}`
              }
              className="mt-4 h-44 w-44 rounded-2xl border-2 border-gold/40 bg-ink p-2.5 shadow-inner [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          </div>
          <p className="mt-3 text-sm font-medium text-muted">
            Collect at the QR pickup counter
          </p>
        </section>
      </div>
    </AdminShell>
  );
}

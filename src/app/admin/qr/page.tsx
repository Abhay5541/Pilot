"use client";

import * as React from "react";
import QRCode from "qrcode";
import { AdminShell } from "@/components/AdminShell";
import { THEATRE_CONFIG } from "@/lib/data";

export default function AdminQrPage() {
  const [screenNumber, setScreenNumber] = React.useState("2");
  const [headline, setHeadline] = React.useState(
    "Scan. Order. Skip the queue."
  );
  const [svgMarkup, setSvgMarkup] = React.useState("");
  const [origin, setOrigin] = React.useState("https://theatresnacks.app");

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const targetPath = `/t/${THEATRE_CONFIG.slug}/s/${screenNumber}`;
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
    a.download = `screen-${screenNumber}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell active="qr">
      <h1 className="font-display text-3xl font-bold">QR codes</h1>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5">
          <label className="block text-sm">
            Screen number
            <select
              value={screenNumber}
              onChange={(e) => setScreenNumber(e.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
            >
              <option value="1">Screen 1</option>
              <option value="2">Screen 2</option>
              <option value="3">Screen 3</option>
            </select>
          </label>
          <label className="mt-4 block text-sm">
            Poster headline
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
            />
          </label>
          <p className="mt-4 text-xs text-muted">
            Scannable URL:{" "}
            <code className="break-all text-gold">{fullUrl}</code>
          </p>
        </section>

        <section className="flex flex-col items-center rounded-2xl border border-line bg-surface p-6 text-center text-ink">
          <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold">
            {THEATRE_CONFIG.name} · Screen {screenNumber}
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold uppercase">
            {headline}
          </h2>
          <div
            aria-label={`Scannable QR code for Screen ${screenNumber}`}
            className="mt-4 h-44 w-44 rounded-xl bg-ink p-2 [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
          <p className="mt-3 text-sm font-medium text-muted">
            Collect at the QR pickup counter
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={downloadSvg}
              className="min-h-[44px] rounded-lg bg-gold px-4 py-2 text-sm font-bold text-bg cursor-pointer"
            >
              Download SVG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink cursor-pointer"
            >
              Print / PDF
            </button>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

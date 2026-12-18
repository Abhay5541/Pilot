"use client";

import * as React from "react";
import QRCode from "qrcode";
import {
  formatRupees,
  type Order,
  type TheatreSettings,
} from "@/lib/types";

export interface PrintableBillProps {
  order: Order;
  settings: TheatreSettings;
  ebillOrigin?: string;
  preview?: boolean;
}

export function PrintableBill({
  order,
  settings,
  ebillOrigin,
  preview = false,
}: PrintableBillProps) {
  const [qrSvg, setQrSvg] = React.useState("");

  const origin =
    ebillOrigin ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://theatresnacks.app");
  const ebillUrl = `${origin}/order/${encodeURIComponent(order.id)}`;

  React.useEffect(() => {
    let cancelled = false;
    void QRCode.toString(ebillUrl, {
      type: "svg",
      margin: 0,
      color: { dark: "#111111", light: "#FFFFFF" },
    })
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ebillUrl]);

  const halfTaxPct = Number(((settings.taxRate * 100) / 2).toFixed(2));
  const cgstPaise = Math.floor(order.taxPaise / 2);
  const sgstPaise = order.taxPaise - cgstPaise;

  const formattedDate = React.useMemo(() => {
    const d = new Date(order.createdAt);
    if (Number.isNaN(d.getTime())) return order.createdAt;
    return d.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }, [order.createdAt]);

  return (
    <div
      className={[
        "mx-auto w-full max-w-[304px] bg-white px-4 py-4 font-sans text-[11px] leading-snug text-neutral-900",
        preview
          ? "rounded-2xl border border-neutral-200 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.65)]"
          : "thermal-bill-sheet",
      ].join(" ")}
    >
      {/* Theatre & Legal Header */}
      <div className="text-center">
        <p className="font-display text-base font-bold uppercase tracking-wide text-neutral-950">
          {settings.name || "CINEMA"}
        </p>
        {settings.ownerName?.trim() && (
          <p className="mt-0.5 text-[10px] font-semibold text-neutral-700">
            {settings.ownerName.trim()}
          </p>
        )}
        {settings.theatreAddress?.trim() && (
          <p className="mt-0.5 text-[10px] text-neutral-600">
            {settings.theatreAddress.trim()}
          </p>
        )}
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] text-neutral-600">
          {settings.gstNumber?.trim() && (
            <span>GSTIN: {settings.gstNumber.trim().toUpperCase()}</span>
          )}
          {settings.fssaiNumber?.trim() && (
            <span>FSSAI: {settings.fssaiNumber.trim()}</span>
          )}
        </div>
        {settings.supportPhone?.trim() && (
          <p className="mt-0.5 text-[10px] text-neutral-600">
            Ph: {settings.supportPhone.trim()}
          </p>
        )}
      </div>

      <div className="my-2.5 border-t border-dashed border-neutral-300" />

      {/* Hero Bag-Tag Block */}
      <div className="rounded-xl border border-neutral-900/15 bg-neutral-50 px-3 py-2.5 text-center">
        <p className="text-[9px] font-bold uppercase tracking-[1.4px] text-neutral-500">
          Pickup Token · Bag Tag
        </p>
        <p className="mt-0.5 font-display text-3xl font-bold leading-none tracking-tight text-neutral-950">
          {order.token}
        </p>
        <p className="mt-1.5 text-[11px] font-bold text-neutral-900">
          Screen {order.screenNumber} · Seat {order.seatNumber}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-neutral-600">
          {order.customerName} · {order.movieName}
        </p>
      </div>

      {/* Invoice Meta */}
      <div className="mt-2.5 space-y-0.5 text-[10px] text-neutral-600">
        <div className="flex justify-between gap-2">
          <span>Order ID</span>
          <span className="font-mono font-semibold text-neutral-900">
            {order.id}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Date</span>
          <span className="tabular-nums text-neutral-800">{formattedDate}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Payment</span>
          <span className="font-semibold text-neutral-900">
            PAID · UPI{order.upiRef ? ` (${order.upiRef.slice(-6)})` : ""}
          </span>
        </div>
      </div>

      <div className="my-2.5 border-t border-dashed border-neutral-300" />

      {/* Itemized Table */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-[24px_1fr_54px] gap-1 text-[9px] font-bold uppercase tracking-wider text-neutral-500">
          <span>Qty</span>
          <span>Item</span>
          <span className="text-right">Amt</span>
        </div>
        {order.items.map((item) => (
          <div
            key={item.itemId}
            className="grid grid-cols-[24px_1fr_54px] items-start gap-1 text-[11px]"
          >
            <span className="font-bold tabular-nums text-neutral-900">
              {item.quantity}×
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-neutral-900 leading-tight">
                {item.name}
              </p>
              <p className="text-[9px] text-neutral-500 tabular-nums">
                @ {formatRupees(item.unitPricePaise)}
              </p>
            </div>
            <span className="text-right font-semibold tabular-nums text-neutral-900">
              {formatRupees(item.lineTotalPaise)}
            </span>
          </div>
        ))}
      </div>

      <div className="my-2.5 border-t border-dashed border-neutral-300" />

      {/* Tax & Totals */}
      <div className="space-y-1 text-[10px]">
        <div className="flex justify-between text-neutral-600">
          <span>Subtotal</span>
          <span className="tabular-nums text-neutral-900">
            {formatRupees(order.subtotalPaise)}
          </span>
        </div>
        {order.taxPaise > 0 && (
          <>
            <div className="flex justify-between text-neutral-600">
              <span>CGST ({halfTaxPct}%)</span>
              <span className="tabular-nums text-neutral-900">
                {formatRupees(cgstPaise)}
              </span>
            </div>
            <div className="flex justify-between text-neutral-600">
              <span>SGST ({halfTaxPct}%)</span>
              <span className="tabular-nums text-neutral-900">
                {formatRupees(sgstPaise)}
              </span>
            </div>
          </>
        )}
        {(order.platformFeePaise ?? 0) > 0 && (
          <div className="flex justify-between text-neutral-600">
            <span>Platform fee</span>
            <span className="tabular-nums text-neutral-900">
              {formatRupees(order.platformFeePaise ?? 0)}
            </span>
          </div>
        )}
        <div className="mt-1.5 flex items-baseline justify-between border-t border-dashed border-neutral-300 pt-1.5 text-sm font-bold text-neutral-950">
          <span>TOTAL PAID</span>
          <span className="tabular-nums">{formatRupees(order.totalPaise)}</span>
        </div>
      </div>

      <div className="my-2.5 border-t border-dashed border-neutral-300" />

      {/* E-bill QR + Footer */}
      <div className="flex items-center gap-2.5">
        {qrSvg && (
          <div
            aria-hidden="true"
            className="h-12 w-12 shrink-0 rounded border border-neutral-200 bg-white p-1 [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
        )}
        <div className="min-w-0 flex-1 text-[9px] leading-relaxed text-neutral-600">
          <p className="font-bold uppercase tracking-wider text-neutral-800">
            Tax Invoice · E-Bill
          </p>
          <p className="mt-0.5">
            {settings.ebillFooterNote?.trim() ||
              "Collect your order at the QR pickup counter."}
          </p>
        </div>
      </div>
    </div>
  );
}

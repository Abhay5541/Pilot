"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { OrderStatus } from "@/lib/types";

export interface TokenTicketProps {
  token: string;
  theatreName: string;
  screenNumber: number;
  movieName: string;
  customerName?: string;
  seatNumber?: string;
  status: OrderStatus;
}

const BARCODE_BARS = [
  { x: 0, w: 1 },
  { x: 5, w: 2 },
  { x: 10, w: 3 },
  { x: 15, w: 1 },
  { x: 20, w: 2 },
  { x: 25, w: 3 },
  { x: 30, w: 1 },
  { x: 35, w: 2 },
  { x: 40, w: 3 },
  { x: 45, w: 1 },
  { x: 50, w: 2 },
  { x: 55, w: 3 },
  { x: 60, w: 1 },
  { x: 65, w: 2 },
  { x: 70, w: 3 },
  { x: 75, w: 1 },
  { x: 80, w: 2 },
  { x: 85, w: 3 },
  { x: 90, w: 1 },
  { x: 95, w: 2 },
  { x: 100, w: 3 },
  { x: 105, w: 1 },
  { x: 110, w: 2 },
  { x: 115, w: 3 },
  { x: 120, w: 1 },
  { x: 125, w: 2 },
  { x: 130, w: 3 },
  { x: 135, w: 1 },
  { x: 140, w: 2 },
  { x: 145, w: 3 },
  { x: 150, w: 1 },
  { x: 155, w: 2 },
  { x: 160, w: 3 },
  { x: 165, w: 1 },
  { x: 170, w: 2 },
  { x: 175, w: 3 },
  { x: 180, w: 1 },
  { x: 185, w: 2 },
  { x: 190, w: 3 },
  { x: 195, w: 1 },
];

export function TokenTicket({
  token,
  theatreName,
  screenNumber,
  movieName,
  customerName,
  seatNumber,
  status,
}: TokenTicketProps) {
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [7, -7]), {
    stiffness: 260,
    damping: 22,
  });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-9, 9]), {
    stiffness: 260,
    damping: 22,
  });
  const sheenX = useTransform(pointerX, [-0.5, 0.5], ["0%", "100%"]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  if (status === "collected") {
    return (
      <div className="relative rounded-[20px] border border-line bg-surface-elevated p-6 text-center">
        <div className="font-display text-[80px] font-bold tracking-[3px] leading-[1.1] text-muted line-through">
          {token}
        </div>
        <div className="absolute top-[66px] left-12 -rotate-12 border-4 border-ok text-ok rounded-[10px] px-3.5 py-0.5 font-display text-[32px] font-bold tracking-wide">
          COLLECTED
        </div>
      </div>
    );
  }

  if (status === "refunded" || status === "cancelled") {
    return (
      <div className="relative rounded-[20px] border border-line bg-surface-elevated p-6 text-center">
        <div className="font-display text-[80px] font-bold tracking-[3px] leading-[1.1] text-muted line-through">
          {token}
        </div>
        <div className="mt-2 inline-block border-2 border-danger text-danger rounded-[10px] px-3 py-0.5 font-display text-xl font-bold uppercase tracking-wide">
          {status}
        </div>
      </div>
    );
  }

  const isReady = status === "ready";

  return (
    <div style={{ perspective: 900 }}>
      <motion.div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        initial={isReady ? { rotateX: -18, scale: 0.94 } : false}
        animate={{ rotateX: 0, scale: 1 }}
        transition={{ type: "spring", bounce: 0.25, duration: 0.55 }}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className={[
          "relative overflow-hidden rounded-[22px] px-5 py-[18px] text-center text-bg transition-colors duration-300 shadow-[0_18px_40px_-14px_color-mix(in_srgb,var(--color-gold)_45%,transparent)]",
          isReady ? "bg-ok shadow-[0_18px_40px_-14px_color-mix(in_srgb,var(--color-ok)_45%,transparent)]" : "bg-gold",
        ].join(" ")}
      >
        <motion.div
          aria-hidden="true"
          style={{ left: sheenX }}
          className="pointer-events-none absolute inset-y-0 w-28 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />

        <div className="text-[13px] font-semibold">
          {theatreName} · Screen {screenNumber}
          {seatNumber ? ` · Seat ${seatNumber}` : ""}
        </div>
        <div className="text-[13px] opacity-90">
          {movieName}
          {customerName ? ` · ${customerName}` : ""}
        </div>

        <div className="font-display text-[84px] font-bold tracking-[3px] leading-[1.1] mt-2">
          {token}
        </div>
        <div className="text-xs font-semibold tracking-wider uppercase">
          {isReady ? "READY FOR PICKUP" : "YOUR TOKEN"}
        </div>

        {/* Ticket tear-line notches */}
        <div
          aria-hidden="true"
          className="absolute -left-[11px] top-[168px] w-[22px] h-[22px] rounded-full bg-bg"
        />
        <div
          aria-hidden="true"
          className="absolute -right-[11px] top-[168px] w-[22px] h-[22px] rounded-full bg-bg"
        />
        <div
          aria-hidden="true"
          className="border-t-2 border-dashed border-bg/45 mt-5 mb-3.5"
        />

        <svg
          width="200"
          height="34"
          viewBox="0 0 200 34"
          aria-hidden="true"
          className="mx-auto"
        >
          {BARCODE_BARS.map((bar) => (
            <rect
              key={bar.x}
              x={bar.x}
              y={0}
              width={bar.w}
              height={34}
              className="fill-bg"
            />
          ))}
        </svg>
      </motion.div>
    </div>
  );
}

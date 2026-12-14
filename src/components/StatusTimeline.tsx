"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatRupees, type OrderStatus } from "@/lib/types";
import { Card } from "./Card";

export interface StatusTimelineProps {
  status: OrderStatus;
  totalPaise: number;
  upiRef?: string;
  token: string;
}

type StepState = "done" | "active" | "pending";

interface TimelineStep {
  key: string;
  label: string;
  subtitle: string;
  state: StepState;
}

function getSteps(
  status: OrderStatus,
  totalPaise: number,
  upiRef: string | undefined,
  token: string
): TimelineStep[] {
  const paidDone = status !== "pending_payment";
  const acceptedDone =
    status === "accepted" ||
    status === "preparing" ||
    status === "packing" ||
    status === "ready" ||
    status === "collected";
  const preparingDone = status === "ready" || status === "collected";
  const readyDone = status === "collected";

  return [
    {
      key: "paid",
      label: "Paid",
      subtitle: `${formatRupees(totalPaise)} · UPI ref ${upiRef ?? "pending"}`,
      state: paidDone ? "done" : "active",
    },
    {
      key: "accepted",
      label: "Order Accepted",
      subtitle: acceptedDone
        ? "Confirmed by kitchen"
        : status === "paid"
        ? "Waiting for kitchen to accept"
        : "Pending",
      state: acceptedDone ? "done" : status === "paid" ? "active" : "pending",
    },
    {
      key: "preparing",
      label: "Preparing & Packing",
      subtitle: preparingDone
        ? "Packed and labelled"
        : status === "preparing" || status === "packing"
        ? "Kitchen is preparing your snacks"
        : status === "accepted"
        ? "Queued in kitchen"
        : "Waiting",
      state: preparingDone
        ? "done"
        : status === "preparing" || status === "packing" || status === "accepted"
        ? "active"
        : "pending",
    },
    {
      key: "ready",
      label: "Packed / Ready",
      subtitle:
        status === "ready"
          ? `Waiting on the shelf, token ${token}`
          : readyDone
          ? "Picked up"
          : "We will alert you here",
      state: readyDone ? "done" : status === "ready" ? "active" : "pending",
    },
    {
      key: "collected",
      label: "Collected",
      subtitle:
        status === "collected" ? "Handed over" : "Show token at the counter",
      state: status === "collected" ? "done" : "pending",
    },
  ];
}

export function StatusTimeline({
  status,
  totalPaise,
  upiRef,
  token,
}: StatusTimelineProps) {
  const steps = getSteps(status, totalPaise, upiRef, token);

  return (
    <Card className="flex flex-col">
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;
        return (
          <div key={step.key} className="flex gap-3.5">
            <div className="flex flex-col items-center">
              <div className="relative h-[26px] w-[26px] shrink-0">
                <AnimatePresence mode="popLayout" initial={false}>
                  {step.state === "done" ? (
                    <motion.div
                      key="done"
                      initial={{ scale: 0.75, opacity: 0, filter: "blur(2px)" }}
                      animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                      exit={{ scale: 0.75, opacity: 0, filter: "blur(2px)" }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-ok"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        strokeWidth="3.5"
                        aria-hidden="true"
                        className="stroke-bg"
                      >
                        <path d="M5 12l5 5 9-10" />
                      </svg>
                    </motion.div>
                  ) : step.state === "active" ? (
                    <motion.div
                      key="active"
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.85, opacity: 0 }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      className="h-[26px] w-[26px] rounded-full bg-gold"
                    />
                  ) : (
                    <motion.div
                      key="pending"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="h-[26px] w-[26px] rounded-full border-2 border-line"
                    />
                  )}
                </AnimatePresence>
              </div>

              {!isLast && (
                <div
                  aria-hidden="true"
                  className={[
                    "my-1 w-0.5 flex-1 min-h-[16px] transition-colors duration-300",
                    step.state === "done" ? "bg-ok/50" : "bg-line",
                  ].join(" ")}
                />
              )}
            </div>

            <div className={isLast ? "pb-0" : "pb-3.5"}>
              <div
                className={[
                  "font-semibold text-[15px]",
                  step.state === "pending" ? "text-muted" : "text-ink",
                ].join(" ")}
              >
                {step.label}
              </div>
              <div className="text-[13px] text-muted">{step.subtitle}</div>
            </div>
          </div>
        );
      })}
    </Card>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { formatRupees, type Order } from "@/lib/types";
import { Button, Card, Header } from "@/components";
import { THEATRE_CONFIG } from "@/lib/data";

function PaymentPendingContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params.id;

  const [order, setOrder] = React.useState<Order | null>(null);
  const [checking, setChecking] = React.useState(false);

  const checkStatus = React.useCallback(async () => {
    if (!orderId) return;
    setChecking(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { order?: Order };
        if (data.order) {
          setOrder(data.order);
          if (
            data.order.status === "paid" ||
            data.order.status === "accepted" ||
            data.order.status === "preparing" ||
            data.order.status === "packing" ||
            data.order.status === "ready" ||
            data.order.status === "collected"
          ) {
            router.push(`/order/${encodeURIComponent(orderId)}`);
          }
        }
      }
    } finally {
      setChecking(false);
    }
  }, [orderId, router]);

  React.useEffect(() => {
    void checkStatus();
    const timer = setInterval(() => {
      void checkStatus();
    }, 3500);
    return () => clearInterval(timer);
  }, [checkStatus]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
      <Header brandIcon title={THEATRE_CONFIG.name} subtitle="Payment check" />

      <main className="flex flex-1 flex-col justify-center px-5 py-6">
        <Card className="p-6 text-center">
          <div
            aria-hidden="true"
            className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold/15"
          >
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, ease: "linear", duration: 1.1 }}
              className="h-9 w-9 rounded-full border-3 border-line border-t-gold"
            />
          </div>

          <h1 className="font-display mt-5 text-3xl font-bold tracking-wide">
            CONFIRMING PAYMENT
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Waiting for UPI bank confirmation. Keep this screen open — it
            usually updates within 30 seconds.
          </p>

          {order && (
            <div className="mt-5 rounded-[14px] border border-line bg-surface-elevated p-3.5 text-left text-sm text-muted">
              <div className="flex justify-between py-1">
                <span>Amount</span>
                <span className="font-semibold text-ink">
                  {formatRupees(order.totalPaise)}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span>Reference</span>
                <span className="text-ink">{order.id}</span>
              </div>
            </div>
          )}

          <p className="mt-4 text-xs text-muted">
            Paid already?{" "}
            <Link href="/find" className="text-gold underline">
              Look up your order by phone
            </Link>
          </p>
        </Card>
      </main>

      <div className="border-t border-line/70 bg-surface/90 px-5 pb-7 pt-4 backdrop-blur-md">
        <Button fullWidth disabled={checking} onClick={checkStatus}>
          {checking ? "Checking status..." : "Check status now"}
        </Button>
      </div>
    </div>
  );
}

export default function PaymentPendingPage() {
  return (
    <React.Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <PaymentPendingContent />
    </React.Suspense>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { formatRupees, type Order } from "@/lib/types";
import { Button, Card, Header } from "@/components";
import { THEATRE_CONFIG } from "@/lib/types";
import { subscribeToSingleOrder } from "@/lib/realtime";

function PaymentPendingContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const orderId = params.id;

  const [order, setOrder] = React.useState<Order | null>(null);
  const [checking, setChecking] = React.useState(false);
  const lastUpdatedMsRef = React.useRef<number>(0);

  const checkStatus = React.useCallback(async () => {
    if (!orderId) return;
    setChecking(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const url =
        lastUpdatedMsRef.current > 0
          ? `/api/orders/${encodeURIComponent(orderId)}?since=${lastUpdatedMsRef.current}`
          : `/api/orders/${encodeURIComponent(orderId)}`;
      const res = await fetch(url, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.status === 304) {
        return;
      }
      if (res.status === 404) {
        router.replace("/find");
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { order?: Order };
        if (data.order) {
          const ts = Date.parse(data.order.updatedAt);
          if (Number.isFinite(ts) && ts > lastUpdatedMsRef.current) {
            lastUpdatedMsRef.current = ts;
          }
          setOrder(data.order);
          if (
            data.order.status === "paid" ||
            data.order.status === "accepted" ||
            data.order.status === "preparing" ||
            data.order.status === "packing" ||
            data.order.status === "ready" ||
            data.order.status === "collected"
          ) {
            router.replace(`/order/${encodeURIComponent(orderId)}`);
          } else if (
            data.order.status === "cancelled" ||
            data.order.status === "refunded"
          ) {
            router.replace(`/order/${encodeURIComponent(orderId)}/failed`);
          }
        }
      }
    } catch {
      // Retry cleanly on next poll
    } finally {
      clearTimeout(timeoutId);
      setChecking(false);
    }
  }, [orderId, router]);

  React.useEffect(() => {
    void checkStatus();
    const unsubscribeRealtime = orderId
      ? subscribeToSingleOrder(orderId, () => void checkStatus())
      : () => {};
    const timer = setInterval(() => {
      if (!document.hidden) void checkStatus();
    }, 3500);
    const onVisible = () => {
      if (!document.hidden) void checkStatus();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribeRealtime();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [checkStatus, orderId]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
      <Header
        brandIcon
        title={order?.theatreName ?? THEATRE_CONFIG.name}
        subtitle="Payment check"
      />

      <main className="flex flex-1 flex-col justify-center px-5 py-6">
        <Card className="p-6 text-center">
          <div
            aria-hidden="true"
            className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold/15"
          >
            <motion.span
              animate={prefersReducedMotion ? undefined : { rotate: 360 }}
              transition={
                prefersReducedMotion
                  ? undefined
                  : { repeat: Infinity, ease: "linear", duration: 1.1 }
              }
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
            <div className="mt-5 border-t border-line/70 pt-4 text-left text-sm text-muted">
              <div className="flex justify-between py-1">
                <span>Amount</span>
                <span className="font-semibold text-ink">
                  {formatRupees(order.totalPaise)}
                </span>
              </div>
            </div>
          )}

          <div className="mt-5">
            <Button fullWidth disabled={checking} onClick={checkStatus}>
              {checking ? "Checking status..." : "Check status now"}
            </Button>
          </div>

          <p className="mt-4 text-xs text-muted">
            Paid already?{" "}
            <Link href="/find" className="text-gold underline">
              Look up your order by phone
            </Link>
          </p>
        </Card>
      </main>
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

import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOrder } from "@/lib/data";
import { formatRupees } from "@/lib/types";
import { Card, Header } from "@/components";

async function FailedLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getOrder(id);

  if (!order) {
    redirect("/find");
  }

  const payHref = `/t/${order.theatreSlug}/s/${order.screenNumber}/pay?orderId=${encodeURIComponent(order.id)}`;
  const cartHref = `/t/${order.theatreSlug}/s/${order.screenNumber}/cart`;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
      <Header
        brandIcon
        title={order.theatreName}
        subtitle={`Screen ${order.screenNumber} · Seat ${order.seatNumber}`}
      />

      <main className="flex flex-1 flex-col justify-center px-5 py-6">
        <Card className="border-danger/50 p-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-danger/15 text-3xl font-bold text-danger">
            !
          </div>
          <h1 className="font-display mt-5 text-3xl font-bold tracking-wide">
            PAYMENT DID NOT GO THROUGH
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Your cart is still saved. If money was deducted, your bank refunds
            it automatically in 3–5 working days.
          </p>

          <div className="mt-5 rounded-[14px] border border-line bg-surface-elevated p-3.5 text-left text-sm text-muted">
            {order.items.map((item) => (
              <div key={item.itemId} className="flex justify-between py-1">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span className="text-ink">
                  {formatRupees(item.lineTotalPaise)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </main>

      <div className="space-y-2.5 border-t border-line/70 bg-surface/90 px-5 pb-7 pt-4 backdrop-blur-md">
        <Link
          href={payHref}
          className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)]"
        >
          Retry UPI payment
        </Link>
        <Link
          href={cartHref}
          className="flex min-h-[44px] w-full items-center justify-center rounded-[12px] border border-line font-semibold text-ink"
        >
          Edit cart
        </Link>
      </div>
    </div>
  );
}

export default function PaymentFailedPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <FailedLoader params={params} />
    </Suspense>
  );
}

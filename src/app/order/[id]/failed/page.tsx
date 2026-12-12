import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getOrder } from "@/lib/data";
import { formatRupees } from "@/lib/types";
import { Card, Header } from "@/components";
import { AnimatedStateIcon } from "@/components/AnimatedStateIcon";
import { SupportPhoneText } from "@/components/CartContext";

async function FailedLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const order = await getOrder(id);

  if (!order) {
    redirect("/find");
  }

  if (order.status !== "pending_payment" && order.status !== "cancelled") {
    redirect(`/order/${order.id}`);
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
        <Card className="border-line p-6 text-center">
          <AnimatedStateIcon kind="error" />
          <h1 className="font-display mt-5 text-3xl font-bold tracking-wide">
            PAYMENT DID NOT GO THROUGH
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Your cart is still saved. You can retry with any UPI app right away.
          </p>

          <div className="mt-4 rounded-xl border border-line/70 bg-bg/60 px-4 py-3 text-xs leading-relaxed text-muted">
            <span className="font-semibold text-ink">Your money is safe:</span>{" "}
            If any amount was debited, your bank auto-refunds it within 3–5
            working days. Need help? Call{" "}
            <strong className="text-ink">
              <SupportPhoneText />
            </strong>
            .
          </div>

          <div className="mt-6 space-y-3">
            {order.status === "pending_payment" ? (
              <>
                <Link
                  href={payHref}
                  className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] transition-transform active:scale-[0.98]"
                >
                  Retry UPI payment · {formatRupees(order.totalPaise)}
                </Link>
                <Link
                  href={cartHref}
                  className="inline-flex min-h-[44px] items-center justify-center px-4 text-sm font-semibold text-muted underline underline-offset-4 transition-colors hover:text-ink"
                >
                  Edit cart
                </Link>
              </>
            ) : (
              <Link
                href={cartHref}
                className="flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-gold font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_45%,transparent)] transition-transform active:scale-[0.98]"
              >
                Back to cart
              </Link>
            )}
          </div>
        </Card>
      </main>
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

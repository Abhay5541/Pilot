import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getOrder } from "@/lib/data";
import { OrderClient } from "./OrderClient";

async function OrderLoader({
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

  if (order.status === "pending_payment") {
    redirect(
      `/t/${encodeURIComponent(order.theatreSlug)}/s/${order.screenNumber}/pay?orderId=${encodeURIComponent(order.id)}`
    );
  }
  if (order.status === "cancelled") {
    redirect(`/order/${encodeURIComponent(order.id)}/failed`);
  }

  return <OrderClient initialOrder={order} />;
}

function OrderSkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg p-5 text-ink">
      <div className="h-11 w-32 animate-pulse rounded-xl bg-surface" />
      <div className="mt-4 h-12 w-full animate-pulse rounded-xl bg-surface" />
      <div className="mt-4 h-64 w-full animate-pulse rounded-[20px] bg-surface" />
      <div className="mt-4 h-48 w-full animate-pulse rounded-[16px] bg-surface" />
    </div>
  );
}

export default function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <OrderLoader params={params} />
    </Suspense>
  );
}

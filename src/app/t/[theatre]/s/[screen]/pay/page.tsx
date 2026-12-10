import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getOrder } from "@/lib/data";
import { PayClient } from "./PayClient";

async function PayLoader({
  params,
  searchParams,
}: {
  params: Promise<{ theatre: string; screen: string }>;
  searchParams: Promise<{ orderId?: string }>;
}) {
  await connection();
  const { theatre, screen } = await params;
  const { orderId } = await searchParams;

  if (!orderId) {
    redirect(`/t/${theatre}/s/${screen}/cart`);
  }

  const order = await getOrder(orderId);
  if (!order) {
    redirect(`/t/${theatre}/s/${screen}/cart`);
  }

  if (order.status === "cancelled" || order.status === "refunded") {
    redirect(`/order/${encodeURIComponent(order.id)}/failed`);
  }
  if (order.status !== "pending_payment") {
    redirect(`/order/${encodeURIComponent(order.id)}`);
  }

  return <PayClient order={order} />;
}

function PaySkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg p-5 text-ink">
      <div className="h-11 w-36 animate-pulse rounded-xl bg-surface" />
      <div className="mx-auto mt-8 h-20 w-44 animate-pulse rounded-2xl bg-surface" />
      <div className="mt-8 grid grid-cols-3 gap-2">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-28 animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    </div>
  );
}

export default function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ theatre: string; screen: string }>;
  searchParams: Promise<{ orderId?: string }>;
}) {
  return (
    <Suspense fallback={<PaySkeleton />}>
      <PayLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getMenu } from "@/lib/data";
import { getErrorRoute } from "@/lib/types";
import { CartClient } from "./CartClient";

async function CartLoader({
  params,
}: {
  params: Promise<{ theatre: string; screen: string }>;
}) {
  await connection();
  const { theatre, screen } = await params;
  if (!/^\d+$/.test(screen)) {
    redirect(getErrorRoute("INVALID_QR"));
  }
  const screenNumber = Number.parseInt(screen, 10);

  if (!Number.isSafeInteger(screenNumber) || screenNumber < 1 || screenNumber > 99) {
    redirect(getErrorRoute("INVALID_QR"));
  }

  const result = await getMenu(theatre, screenNumber);
  if (!result.ok) {
    redirect(getErrorRoute(result.error));
  }

  return <CartClient menu={result.data} />;
}

function CartSkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg p-5 text-ink">
      <div className="h-11 w-40 animate-pulse rounded-xl bg-surface" />
      <div className="mt-4 space-y-3">
        {[1, 2].map((n) => (
          <div key={n} className="h-20 w-full animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    </div>
  );
}

export default function CartPage({
  params,
}: {
  params: Promise<{ theatre: string; screen: string }>;
}) {
  return (
    <Suspense fallback={<CartSkeleton />}>
      <CartLoader params={params} />
    </Suspense>
  );
}

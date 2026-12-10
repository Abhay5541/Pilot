import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getMenu } from "@/lib/data";
import { getErrorRoute } from "@/lib/types";
import { MenuClient } from "./MenuClient";

async function MenuLoader({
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

  return <MenuClient menu={result.data} />;
}

function MenuSkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <div className="h-[68px] border-b border-line/60 bg-surface/60 px-5 py-3.5" />
      <div className="p-5">
        <div className="h-[92px] w-full animate-pulse rounded-[20px] bg-surface" />
        <div className="mt-4 flex gap-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-9 w-20 animate-pulse rounded-full bg-surface"
            />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-[228px] animate-pulse rounded-[18px] bg-surface"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MenuPage({
  params,
}: {
  params: Promise<{ theatre: string; screen: string }>;
}) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuLoader params={params} />
    </Suspense>
  );
}

import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  getCookieNameForRole,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";
import { getOwnerSummary } from "@/lib/data";
import { OwnerClient } from "./OwnerClient";

async function OwnerLoader() {
  await connection();
  const cookieStore = await cookies();
  const token =
    cookieStore.get(getCookieNameForRole("owner"))?.value ??
    cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session || session.role !== "owner") {
    redirect("/owner/login");
  }

  const initialSummary = await getOwnerSummary("today").catch(() => null);
  return <OwnerClient initialSummary={initialSummary} />;
}

function OwnerFallback() {
  return <OwnerClient initialSummary={null} />;
}

export default function OwnerPage() {
  return (
    <Suspense fallback={<OwnerFallback />}>
      <OwnerLoader />
    </Suspense>
  );
}

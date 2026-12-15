import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import {
  createOrder,
  getOrdersLastUpdatedMs,
  listActiveStaffOrders,
  listOrders,
} from "@/lib/data";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const auth = await requireRole(request, ["staff", "admin"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const sinceParam = searchParams.get("since");
  const sinceMs = sinceParam ? Number.parseInt(sinceParam, 10) : NaN;
  if (Number.isFinite(sinceMs) && sinceMs > 0) {
    const latestMs = await getOrdersLastUpdatedMs();
    if (latestMs > 0 && latestMs <= sinceMs) {
      return new NextResponse(null, {
        status: 304,
        headers: { "Cache-Control": "no-store" },
      });
    }
  }

  const scope = searchParams.get("scope");
  const orders =
    scope === "active" ? await listActiveStaffOrders() : await listOrders();
  return NextResponse.json(
    { orders },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  // Generous limit to accommodate many moviegoers sharing cinema Wi-Fi NAT.
  const rl = await checkRateLimitAsync(`orders-create:${ip}`, 400, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "PAYMENT_FAILED",
        message: `Too many checkout attempts. Please retry in ${rl.retryAfterSec}s.`,
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  let body: Parameters<typeof createOrder>[0];
  try {
    body = (await request.json()) as Parameters<typeof createOrder>[0];
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "PAYMENT_FAILED",
        message: "Invalid checkout payload.",
      },
      { status: 400 }
    );
  }
  try {
    const result = await createOrder(body);

    if (!result.ok) {
      const status =
        result.error === "SOLD_OUT" || result.error === "PAYMENT_PENDING"
          ? 409
          : result.error === "ORDERING_CLOSED"
          ? 403
          : result.error === "INVALID_QR"
          ? 404
          : 400;
      return NextResponse.json(result, { status });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("[api/orders] Unexpected checkout error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "PAYMENT_FAILED",
        message: "Temporary server issue during checkout. Please retry.",
      },
      { status: 500 }
    );
  }
}

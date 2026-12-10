import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createOrder, getOrdersLastUpdatedMs, listOrders } from "@/lib/data";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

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

  const orders = await listOrders();
  return NextResponse.json(
    { orders },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  // Generous limit to accommodate many moviegoers sharing cinema Wi-Fi NAT.
  const rl = checkRateLimit(`orders-create:${ip}`, 150, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "PAYMENT_FAILED",
        message: `Too many checkout attempts. Please retry in ${rl.retryAfterSec}s.`,
      },
      { status: 429 }
    );
  }
  try {
    const body = await request.json();
    const result = await createOrder(body);

    if (!result.ok) {
      const status =
        result.error === "SOLD_OUT"
          ? 409
          : result.error === "ORDERING_CLOSED"
          ? 403
          : result.error === "INVALID_QR"
          ? 404
          : 400;
      return NextResponse.json(result, { status });
    }

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "PAYMENT_FAILED",
        message: "Could not process checkout request.",
      },
      { status: 400 }
    );
  }
}

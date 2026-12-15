import { NextResponse } from "next/server";
import { findOrdersByPhone } from "@/lib/data";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`orders-find:${ip}`, 120, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  const { searchParams } = new URL(request.url);
  const phone = searchParams.get("phone")?.trim() ?? "";
  const digits = phone.replace(/\D/g, "");

  // Privacy guard: never return other customers' orders on empty or partial queries.
  if (digits.length < 10) {
    return NextResponse.json(
      { orders: [] },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const orders = await findOrdersByPhone(phone);
  return NextResponse.json(
    { orders },
    { headers: { "Cache-Control": "no-store" } }
  );
}

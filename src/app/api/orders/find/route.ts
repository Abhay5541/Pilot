import { NextResponse } from "next/server";
import { findOrdersByPhone, listCurrentShowOrders } from "@/lib/data";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phone = searchParams.get("phone")?.trim() ?? "";

  if (!phone) {
    const recent = await listCurrentShowOrders();
    return NextResponse.json(
      { orders: recent.slice(0, 6) },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const orders = await findOrdersByPhone(phone);
  return NextResponse.json(
    { orders },
    { headers: { "Cache-Control": "no-store" } }
  );
}

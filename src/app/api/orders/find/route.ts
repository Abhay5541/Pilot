import { NextResponse } from "next/server";
import { findOrdersByPhone, listOrders } from "@/lib/data";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phone = searchParams.get("phone")?.trim() ?? "";

  if (!phone) {
    const recent = await listOrders();
    return NextResponse.json(
      { orders: recent.slice(0, 5) },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const orders = await findOrdersByPhone(phone);
  return NextResponse.json(
    { orders },
    { headers: { "Cache-Control": "no-store" } }
  );
}

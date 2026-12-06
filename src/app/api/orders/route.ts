import { NextResponse } from "next/server";
import { createOrder, listOrders } from "@/lib/data";

export async function GET() {
  const orders = await listOrders();
  return NextResponse.json(
    { orders },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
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

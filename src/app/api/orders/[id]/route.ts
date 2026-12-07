import { NextResponse } from "next/server";
import { getOrder, updateOrderStatus } from "@/lib/data";
import { UpdateOrderStatusSchema } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = await getOrder(id);

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ order }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateOrderStatusSchema.safeParse({
      orderId: id,
      status: body?.status,
      refundRequested: body?.refundRequested,
    });

    if (!parsed.success || (!parsed.data.status && typeof parsed.data.refundRequested !== "boolean")) {
      return NextResponse.json(
        { error: parsed.success ? "Nothing to update" : parsed.error.issues[0]?.message ?? "Invalid status" },
        { status: 400 }
      );
    }

    const updated = await updateOrderStatus(
      id,
      parsed.data.status,
      parsed.data.refundRequested
    );
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ order: updated });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import {
  confirmRazorpayPayment,
  findOrderIdByRazorpayOrderId,
  getOrderPaymentMeta,
  updateOrderStatus,
} from "@/lib/data";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            notes?: { orderId?: string };
          };
        };
      };
    };

    const payment = event.payload?.payment?.entity;
    const rzpOrderId = payment?.order_id;
    const rzpPaymentId = payment?.id;
    const orderId =
      payment?.notes?.orderId ??
      (rzpOrderId ? await findOrderIdByRazorpayOrderId(rzpOrderId) : null);

    if (!orderId || !rzpOrderId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    if (event.event === "payment.captured" || event.event === "order.paid") {
      if (rzpPaymentId) {
        const meta = await getOrderPaymentMeta(orderId);
        if (
          meta &&
          typeof payment?.amount === "number" &&
          payment.amount !== meta.totalPaise
        ) {
          return NextResponse.json(
            { error: "Captured amount mismatch" },
            { status: 400 }
          );
        }
        await confirmRazorpayPayment(orderId, rzpOrderId, rzpPaymentId);
      }
    } else if (event.event === "payment.failed") {
      await updateOrderStatus(orderId, "cancelled");
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Malformed webhook" }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { attachRazorpayOrderId, getOrderPaymentMeta } from "@/lib/data";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";
import {
  createRazorpayOrder,
  getRazorpayPublicKey,
  isRazorpayConfigured,
} from "@/lib/razorpay";

const RequestSchema = z.object({
  orderId: z.string().min(1),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`rzp-order:${ip}`, 120, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many payment attempts. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid orderId" }, { status: 400 });
    }

    const meta = await getOrderPaymentMeta(parsed.data.orderId);
    if (!meta) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (meta.status !== "pending_payment") {
      return NextResponse.json(
        { error: "Order is no longer awaiting payment.", status: meta.status },
        { status: 409 }
      );
    }

    if (meta.razorpayOrderId) {
      return NextResponse.json({
        keyId: getRazorpayPublicKey(),
        razorpayOrderId: meta.razorpayOrderId,
        amountPaise: meta.totalPaise,
        currency: "INR",
      });
    }

    const rzpOrder = await createRazorpayOrder({
      amountPaise: meta.totalPaise,
      receipt: meta.id,
      notes: { orderId: meta.id },
    });

    const finalRazorpayOrderId = await attachRazorpayOrderId(
      meta.id,
      rzpOrder.id
    );

    return NextResponse.json({
      keyId: getRazorpayPublicKey(),
      razorpayOrderId: finalRazorpayOrderId,
      amountPaise: meta.totalPaise,
      currency: "INR",
    });
  } catch (err) {
    console.error("Razorpay create order error:", err);
    return NextResponse.json(
      { error: "Could not initialize UPI payment." },
      { status: 502 }
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmRazorpayPayment, getOrderPaymentMeta } from "@/lib/data";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";
import { verifyRazorpayCheckoutSignature } from "@/lib/razorpay";

const VerifySchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`rzp-verify:${ip}`, 120, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many verification attempts. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  try {
    const body = await request.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing Razorpay payment fields." },
        { status: 400 }
      );
    }

    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      parsed.data;

    const meta = await getOrderPaymentMeta(orderId);
    if (!meta) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (!meta.razorpayOrderId || meta.razorpayOrderId !== razorpay_order_id) {
      return NextResponse.json(
        { error: "Order ID mismatch." },
        { status: 400 }
      );
    }

    const valid = verifyRazorpayCheckoutSignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid payment signature." },
        { status: 400 }
      );
    }

    const order = await confirmRazorpayPayment(
      orderId,
      razorpay_order_id,
      razorpay_payment_id
    );
    return NextResponse.json({ ok: true, order });
  } catch {
    return NextResponse.json(
      { error: "Could not verify payment." },
      { status: 400 }
    );
  }
}

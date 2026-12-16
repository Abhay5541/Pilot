import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { clearAllOrdersForLaunch } from "@/lib/data";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";

const ResetSchema = z.object({
  password: z.string().min(1, "Enter your admin password."),
});

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function POST(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;

  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`admin-reset:${ip}`, 5, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = ResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Password required." },
        { status: 400 }
      );
    }

    const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim();
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (process.env.NODE_ENV === "production" && !passwordHash && !envPassword) {
      return NextResponse.json(
        { error: "Admin authentication is not configured." },
        { status: 503 }
      );
    }

    const plainPassword = envPassword || "password";
    const passwordOk = passwordHash
      ? await bcrypt.compare(parsed.data.password, passwordHash)
      : timingSafeEqualString(parsed.data.password, plainPassword);

    if (!passwordOk) {
      return NextResponse.json(
        { error: "Incorrect admin password." },
        { status: 401 }
      );
    }

    const result = await clearAllOrdersForLaunch();
    return NextResponse.json({
      ok: true,
      deletedOrders: result.deletedOrders,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

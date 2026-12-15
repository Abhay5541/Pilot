import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getCookieNameForRole,
  getCookieOptions,
  signSessionToken,
} from "@/lib/auth";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";

const AdminLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`admin-login:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = AdminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const expectedEmail = (
      process.env.ADMIN_EMAIL?.trim() || "admin@cinema.com"
    ).toLowerCase();
    const submittedEmail = parsed.data.email.toLowerCase();

    const emailOk = timingSafeEqualString(submittedEmail, expectedEmail);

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

    if (!emailOk || !passwordOk) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const token = await signSessionToken("admin", expectedEmail);
    const res = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
    res.cookies.set(
      getCookieNameForRole("admin"),
      token,
      getCookieOptions("admin")
    );
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

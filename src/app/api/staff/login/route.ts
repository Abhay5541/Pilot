import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getCookieNameForRole,
  getCookieOptions,
  signSessionToken,
} from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";

const PinSchema = z.object({
  pin: z.string().regex(/^[0-9]{4}$/, "Enter a 4-digit PIN"),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`staff-login:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many PIN attempts. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = PinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid PIN" },
        { status: 400 }
      );
    }

    const settings = await getSettings();
    if (parsed.data.pin !== settings.staffPin) {
      return NextResponse.json(
        { error: "Incorrect PIN. Please try again." },
        { status: 401 }
      );
    }

    const token = await signSessionToken("staff", "kitchen-staff");
    const res = NextResponse.json({ ok: true });
    res.cookies.set(
      getCookieNameForRole("staff"),
      token,
      getCookieOptions("staff")
    );
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

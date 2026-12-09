import { NextResponse } from "next/server";
import { z } from "zod";
import { getSettings } from "@/lib/data";

const PinSchema = z.object({
  pin: z.string().regex(/^[0-9]{4}$/, "Enter a 4-digit PIN"),
});

export async function POST(request: Request) {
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

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { getSettings, updateSettings } from "@/lib/data";

const UpdateSettingsSchema = z.object({
  name: z.string().min(1).optional(),
  tagline: z.string().optional(),
  gstNumber: z.string().optional(),
  taxRate: z.number().min(0).max(0.5).optional(),
  supportPhone: z.string().optional(),
  ebillFooterNote: z.string().optional(),
  cutoffBeforeIntervalMinutes: z.number().int().min(0).max(120).optional(),
  paymentHoldMinutes: z.number().int().min(1).max(30).optional(),
  pauseAllOrdering: z.boolean().optional(),
  pickupCounterLabel: z.string().optional(),
  tokenPrefix: z.string().min(1).max(3).optional(),
  uncollectedHoldWindow: z.string().optional(),
  staffPin: z.string().regex(/^[0-9]{4}$/).optional(),
});

export async function GET() {
  const settings = await getSettings();
  return NextResponse.json(
    { settings },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
        { status: 400 }
      );
    }
    const settings = await updateSettings(parsed.data);
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

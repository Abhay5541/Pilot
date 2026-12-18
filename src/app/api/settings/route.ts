import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromRequest, requireRole } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/data";

const UpdateSettingsSchema = z.object({
  name: z.string().min(1).optional(),
  ownerName: z.string().max(120).optional(),
  theatreAddress: z.string().max(240).optional(),
  tagline: z.string().optional(),
  gstNumber: z.string().optional(),
  fssaiNumber: z.string().max(32).optional(),
  taxRate: z.number().min(0).max(0.5).optional(),
  platformFeeRate: z.number().min(0).max(0.5).optional(),
  supportPhone: z.string().optional(),
  ebillFooterNote: z.string().optional(),
  openBeforeShowMinutes: z.number().int().min(0).max(180).optional(),
  cutoffBeforeIntervalMinutes: z.number().int().min(0).max(120).optional(),
  paymentHoldMinutes: z.number().int().min(1).max(30).optional(),
  lowStockThreshold: z.number().int().min(1).max(50).optional(),
  pauseAllOrdering: z.boolean().optional(),
  screenCount: z.number().int().min(1).max(20).optional(),
  screenTokenPrefixes: z
    .record(z.string(), z.string().trim().min(1).max(3))
    .optional(),
  pickupCounterLabel: z.string().optional(),
  tokenPrefix: z.string().min(1).max(3).optional(),
  uncollectedHoldWindow: z.string().optional(),
  staffPin: z.string().regex(/^[0-9]{4}$/).optional(),
  menuCategories: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(32),
        label: z.string().trim().min(1).max(40),
      })
    )
    .min(1)
    .max(20)
    .optional(),
});

export async function GET(request: Request) {
  const [settings, session] = await Promise.all([
    getSettings(),
    getSessionFromRequest(request),
  ]);
  const payload =
    session?.role === "admin" ? settings : { ...settings, staffPin: "" };
  return NextResponse.json(
    { settings: payload },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json();
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
        { status: 400 }
      );
    }
    const { screenTokenPrefixes, ...rest } = parsed.data;
    const numericPrefixes = screenTokenPrefixes
      ? Object.fromEntries(
          Object.entries(screenTokenPrefixes).map(([k, v]) => [
            Number.parseInt(k, 10),
            v,
          ])
        )
      : undefined;
    const settings = await updateSettings({
      ...rest,
      ...(numericPrefixes ? { screenTokenPrefixes: numericPrefixes } : {}),
    });
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

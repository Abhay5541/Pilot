import { NextResponse } from "next/server";
import { z } from "zod";
import { listScreens, updateScreen } from "@/lib/data";

const UpdateScreenSchema = z.object({
  screenNumber: z.number().int().min(1),
  movieName: z.string().min(1).optional(),
  showTime: z.string().min(1).optional(),
  intervalInMinutes: z.number().int().min(0).optional(),
  orderingOpen: z.boolean().optional(),
});

export async function GET() {
  const screens = await listScreens();
  return NextResponse.json(
    { screens },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = UpdateScreenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid screen update" }, { status: 400 });
    }
    const { screenNumber, ...patch } = parsed.data;
    const updated = await updateScreen(screenNumber, patch);
    if (!updated) {
      return NextResponse.json({ error: "Screen not found" }, { status: 404 });
    }
    return NextResponse.json({ screen: updated });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

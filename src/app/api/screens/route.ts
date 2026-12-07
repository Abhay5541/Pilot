import { NextResponse } from "next/server";
import { z } from "zod";
import { addScreen, listScreens, updateScreen } from "@/lib/data";

const CreateScreenSchema = z.object({
  screenNumber: z.number().int().min(1).optional(),
  movieName: z.string().min(1),
  showTime: z.string().min(1),
  intervalTime: z.string().min(1),
  autoSchedule: z.boolean().optional(),
});

const UpdateScreenSchema = z.object({
  screenNumber: z.number().int().min(1),
  movieName: z.string().min(1).optional(),
  showTime: z.string().min(1).optional(),
  intervalTime: z.string().min(1).optional(),
  autoSchedule: z.boolean().optional(),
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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateScreenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill in movie name, showtime, and interval time." },
        { status: 400 }
      );
    }
    const created = await addScreen(parsed.data);
    if (!created) {
      return NextResponse.json(
        { error: "That screen number already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ screen: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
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

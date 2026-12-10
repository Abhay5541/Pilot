import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  addScreen,
  addShow,
  deleteShow,
  listScreens,
  listShows,
  updateScreen,
  updateShow,
} from "@/lib/data";

const CreateShowSchema = z.object({
  screenNumber: z.number().int().min(1),
  movieName: z.string().trim().min(1),
  startTime: z.string().trim().min(1),
  intervalStartTime: z.string().trim().min(1),
  intervalEndTime: z.string().trim().min(1),
  endTime: z.string().trim().min(1),
});

const CreateScreenSchema = z.object({
  screenNumber: z.number().int().min(1).optional(),
  movieName: z.string().min(1),
  showTime: z.string().min(1),
  intervalTime: z.string().min(1),
  autoSchedule: z.boolean().optional(),
});

const UpdateShowSchema = z.object({
  showId: z.string().min(1),
  movieName: z.string().trim().min(1).optional(),
  startTime: z.string().trim().min(1).optional(),
  intervalStartTime: z.string().trim().min(1).optional(),
  intervalEndTime: z.string().trim().min(1).optional(),
  endTime: z.string().trim().min(1).optional(),
  paused: z.boolean().optional(),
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

export async function GET(request: Request) {
  const auth = await requireRole(request, ["staff", "admin"]);
  if ("error" in auth) return auth.error;
  const [screens, shows] = await Promise.all([listScreens(), listShows()]);
  return NextResponse.json(
    { screens, shows },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if ("startTime" in body && "endTime" in body) {
      const parsed = CreateShowSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              "Please fill in screen, movie name, start, interval start/end, and show end time.",
          },
          { status: 400 }
        );
      }
      const res = await addShow(parsed.data);
      if (!res.ok) {
        return NextResponse.json({ error: res.error }, { status: 409 });
      }
      const [screens, shows] = await Promise.all([listScreens(), listShows()]);
      return NextResponse.json(
        { show: res.show, screens, shows },
        { status: 201 }
      );
    }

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
    const [screens, shows] = await Promise.all([listScreens(), listShows()]);
    return NextResponse.json(
      { screen: created, screens, shows },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (typeof body.showId === "string") {
      const parsed = UpdateShowSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid show update" }, { status: 400 });
      }
      const { showId, ...patch } = parsed.data;
      const updatedShow = await updateShow(showId, patch);
      if (!updatedShow) {
        return NextResponse.json({ error: "Show not found" }, { status: 404 });
      }
      const [screens, shows] = await Promise.all([listScreens(), listShows()]);
      return NextResponse.json({ show: updatedShow, screens, shows });
    }

    const parsed = UpdateScreenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid screen update" }, { status: 400 });
    }
    const { screenNumber, ...patch } = parsed.data;
    const updated = await updateScreen(screenNumber, patch);
    if (!updated) {
      return NextResponse.json({ error: "Screen not found" }, { status: 404 });
    }
    const [screens, shows] = await Promise.all([listScreens(), listShows()]);
    return NextResponse.json({ screen: updated, screens, shows });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;
  const url = new URL(request.url);
  const showId = url.searchParams.get("showId");
  if (!showId) {
    return NextResponse.json({ error: "Missing showId" }, { status: 400 });
  }
  const removed = await deleteShow(showId);
  if (!removed) {
    return NextResponse.json({ error: "Show not found" }, { status: 404 });
  }
  const [screens, shows] = await Promise.all([listScreens(), listShows()]);
  return NextResponse.json({ screens, shows });
}

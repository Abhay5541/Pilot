import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getOrdersLastUpdatedMs, getOwnerSummary } from "@/lib/data";

const RangeSchema = z.enum(["today", "7d", "30d"]).default("today");

export async function GET(request: Request) {
  const auth = await requireRole(request, ["owner"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const parsed = RangeSchema.safeParse(searchParams.get("range") ?? "today");
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid range parameter." },
      { status: 400 }
    );
  }

  const sinceParam = searchParams.get("since");
  const sinceMs = sinceParam ? Number.parseInt(sinceParam, 10) : NaN;

  try {
    if (Number.isFinite(sinceMs) && sinceMs > 0) {
      const latestMs = await getOrdersLastUpdatedMs();
      if (latestMs > 0 && latestMs <= sinceMs) {
        return new NextResponse(null, {
          status: 304,
          headers: { "Cache-Control": "no-store" },
        });
      }
    }

    const summary = await getOwnerSummary(parsed.data);
    return NextResponse.json(
      { summary, lastUpdatedMs: Date.now() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[api/owner/summary] Failed:", err);
    return NextResponse.json(
      { error: "Could not load owner summary." },
      { status: 500 }
    );
  }
}


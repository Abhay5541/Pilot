import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getOrdersLastUpdatedMs, getOwnerSummary } from "@/lib/data";

const YmdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const QuerySchema = z.object({
  range: z.enum(["today", "7d", "30d", "custom"]).default("today"),
  from: YmdSchema.optional(),
  to: YmdSchema.optional(),
});

export async function GET(request: Request) {
  const auth = await requireRole(request, ["owner"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    range: searchParams.get("range") ?? "today",
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid range or date parameter." },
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

    const summary = await getOwnerSummary(
      parsed.data.range,
      parsed.data.from,
      parsed.data.to
    );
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


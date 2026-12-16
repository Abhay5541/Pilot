import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  addMenuItem,
  archiveMenuItem,
  listAllMenuItems,
  setMenuItemStock,
  updateMenuItem,
} from "@/lib/data";
import { MENU_ITEM_ICONS } from "@/lib/types";

const CategorySlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[a-z0-9-]+$/, "Invalid category");

const ImageUrlSchema = z
  .string()
  .trim()
  .max(120_000, "Image size is too large (max ~90 KB compressed).")
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/images/") ||
      /^https:\/\//i.test(val) ||
      /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(val),
    "Use an HTTPS image URL or upload a JPG/PNG/WebP photo."
  )
  .nullable()
  .optional();

const StockPatchSchema = z.object({
  itemId: z.string().min(1),
  inStock: z.boolean(),
  stockQty: z.number().int().min(0).optional(),
  stockDelta: z.number().int().min(-500).max(500).optional(),
});

const AddItemSchema = z.object({
  name: z.string().trim().min(2),
  category: CategorySlugSchema,
  pricePaise: z.number().int().min(100),
  stockQty: z.number().int().min(0),
  description: z.string().trim().optional(),
  isFeatured: z.boolean().optional(),
  savingsPaise: z.number().int().min(0).optional(),
  isVeg: z.boolean().optional(),
  icon: z.enum(MENU_ITEM_ICONS).optional(),
  imageUrl: ImageUrlSchema,
});

const EditItemSchema = z.object({
  itemId: z.string().min(1),
  name: z.string().trim().min(2).optional(),
  category: CategorySlugSchema.optional(),
  pricePaise: z.number().int().min(100).optional(),
  stockQty: z.number().int().min(0).optional(),
  description: z.string().trim().optional(),
  isFeatured: z.boolean().optional(),
  savingsPaise: z.number().int().min(0).optional(),
  isVeg: z.boolean().optional(),
  icon: z.enum(MENU_ITEM_ICONS).optional(),
  imageUrl: ImageUrlSchema,
});

export async function GET(request: Request) {
  const auth = await requireRole(request, ["staff", "admin"]);
  if ("error" in auth) return auth.error;
  const items = await listAllMenuItems();
  return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const auth = await requireRole(request, ["staff", "admin"]);
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json();
    const parsed = StockPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid stock update" },
        { status: 400 }
      );
    }
    const updated = await setMenuItemStock(
      parsed.data.itemId,
      parsed.data.inStock,
      parsed.data.stockQty,
      parsed.data.stockDelta
    );
    if (!updated) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    return NextResponse.json({ item: updated });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json();
    const parsed = AddItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid item" },
        { status: 400 }
      );
    }
    const item = await addMenuItem(parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json();
    const parsed = EditItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid item update" },
        { status: 400 }
      );
    }
    const { itemId, ...patch } = parsed.data;
    const item = await updateMenuItem(itemId, patch);
    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    return NextResponse.json({ item });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireRole(request, ["admin"]);
  if ("error" in auth) return auth.error;
  try {
    const url = new URL(request.url);
    let itemId = url.searchParams.get("itemId")?.trim() ?? "";
    if (!itemId) {
      const body = (await request.json().catch(() => ({}))) as {
        itemId?: string;
      };
      itemId = typeof body.itemId === "string" ? body.itemId.trim() : "";
    }
    if (!itemId) {
      return NextResponse.json({ error: "Missing itemId" }, { status: 400 });
    }
    const ok = await archiveMenuItem(itemId);
    if (!ok) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    return NextResponse.json({ archived: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

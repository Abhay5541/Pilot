"use client";

import * as React from "react";
import Image from "next/image";
import {
  RiCheckLine,
  RiCloseLine,
  RiImage2Line,
  RiSparkling2Line,
  RiUploadCloud2Line,
} from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MENU_ITEM_ICONS, type MenuItemIcon } from "@/lib/types";
import { FoodArt, STUDIO_FOOD_IMAGES } from "@/components/FoodArt";
import { toast } from "@/components/base/toast/toast";

function buildMenuPhotoPrompt(itemName?: string): string {
  const subject = itemName?.trim() || "[ITEM]";
  return `Commercial studio food photography of ${subject}, centered as a single hero subject on a matte dark charcoal slate tabletop against a clean deep charcoal-black studio background. Eye-level slight 15-degree front angle, generous framing with breathing room around the edges, 1:1 square composition. Dramatic warm key lighting from the upper left with a subtle crisp rim light separating the item from the dark background, rich appetizing textures, natural soft contact shadow, minimal realistic garnish or crumbs on the table. Ultra-sharp, photorealistic cinema concession menu style, no text, no logos, no watermarks, no hands or people.`;
}

const ICON_LABELS: Record<MenuItemIcon, string> = {
  popcorn: "Salted Popcorn",
  caramel_popcorn: "Caramel",
  cola: "Cola",
  masala_soda: "Masala Soda",
  nachos: "Nachos",
  samosa: "Samosa",
  nuggets: "Nuggets",
  chicken_popcorn: "Chicken Pop",
  combo: "Combo",
};

async function compressImageToDataUrl(file: File): Promise<{
  dataUrl: string;
  sizeKb: number;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = objectUrl;
    });

    const targetSize = 400;
    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable.");

    // Center-crop square so thumbnails stay crisp at 1:1 aspect ratio
    const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - minSide) / 2;
    const sy = ((img.naturalHeight || img.height) - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

    let dataUrl = canvas.toDataURL("image/webp", 0.82);
    if (dataUrl.startsWith("data:image/webp") && dataUrl.length > 115_000) {
      dataUrl = canvas.toDataURL("image/webp", 0.68);
    }
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    }
    if (dataUrl.length > 118_000) {
      throw new Error("Image is still too large after compression. Try a smaller photo.");
    }

    const sizeKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
    return { dataUrl, sizeKb };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProductImagePicker({
  icon,
  imageUrl,
  onChangeIcon,
  onChangeImageUrl,
  itemName,
  compact = false,
  instanceId = "picker",
}: {
  icon: MenuItemIcon;
  imageUrl: string | null;
  onChangeIcon: (next: MenuItemIcon) => void;
  onChangeImageUrl: (next: string | null) => void;
  itemName?: string;
  compact?: boolean;
  instanceId?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [mode, setMode] = React.useState<"studio" | "upload">(
    imageUrl ? "upload" : "studio"
  );
  const [dragging, setDragging] = React.useState(false);
  const [compressing, setCompressing] = React.useState(false);
  const [uploadMeta, setUploadMeta] = React.useState<string | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [promptCopied, setPromptCopied] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyPrompt = async () => {
    const prompt = buildMenuPhotoPrompt(itemName);
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setPromptCopied(false), 2000);
      const trimmed = itemName?.trim();
      toast.success(
        trimmed
          ? `AI photo prompt copied for "${trimmed}"`
          : "AI photo prompt copied — replace [ITEM] and generate"
      );
    } catch {
      toast.error("Could not access clipboard. Please allow clipboard permission.");
    }
  };

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose a JPG, PNG, or WebP image.");
      return;
    }
    setUploadError(null);
    setCompressing(true);
    try {
      const { dataUrl, sizeKb } = await compressImageToDataUrl(file);
      onChangeImageUrl(dataUrl);
      setUploadMeta(`Optimized · ${sizeKb} KB`);
      setMode("upload");
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not process image."
      );
    } finally {
      setCompressing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-bg/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted">Product photo</span>

        <div
          role="tablist"
          aria-label="Photo source"
          className="inline-flex rounded-full border border-line bg-surface p-0.5"
        >
          {(
            [
              { id: "studio", label: "Studio library", Icon: RiImage2Line },
              { id: "upload", label: "Upload / URL", Icon: RiUploadCloud2Line },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(id)}
                className={[
                  "relative inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition-colors cursor-pointer",
                  active ? "text-bg" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {active && (
                  <motion.span
                    layoutId={`img-mode-${instanceId}`}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: "spring", bounce: 0.14, duration: 0.28 }
                    }
                    className="absolute inset-0 rounded-full bg-gold"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
        {/* Live tactile preview stage */}
        <div className="relative shrink-0 self-start">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={imageUrl || icon}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
              transition={{ type: "spring", bounce: 0, duration: 0.2 }}
              className={[
                "food-stage overflow-hidden rounded-2xl border border-white/10 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.7)]",
                compact ? "h-16 w-16" : "h-20 w-20",
              ].join(" ")}
            >
              <FoodArt
                icon={icon}
                imageUrl={imageUrl ?? undefined}
                className="h-full w-full"
              />
            </motion.div>
          </AnimatePresence>

          {imageUrl && (
            <button
              type="button"
              onClick={() => {
                onChangeImageUrl(null);
                setUploadMeta(null);
                setUploadError(null);
              }}
              aria-label="Remove custom photo"
              title="Revert to studio photo"
              className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border border-line bg-surface-elevated text-ink shadow-md transition-transform hover:border-danger hover:text-danger active:scale-90 cursor-pointer"
            >
              <RiCloseLine className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Mode content */}
        <div className="min-w-0 flex-1">
          {mode === "studio" ? (
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {MENU_ITEM_ICONS.map((preset) => {
                const selected = !imageUrl && icon === preset;
                return (
                  <motion.button
                    key={preset}
                    type="button"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                    onClick={() => {
                      onChangeImageUrl(null);
                      onChangeIcon(preset);
                      setUploadMeta(null);
                    }}
                    className={[
                      "group relative flex flex-col items-center gap-1 rounded-xl border p-1.5 text-center transition-colors cursor-pointer",
                      selected
                        ? "border-gold bg-gold/10 ring-1 ring-gold/40"
                        : "border-line bg-surface hover:border-gold/45",
                    ].join(" ")}
                  >
                    <span className="relative block h-9 w-9 overflow-hidden rounded-lg">
                      <Image
                        src={STUDIO_FOOD_IMAGES[preset]}
                        alt=""
                        fill
                        sizes="36px"
                        quality={75}
                        className="object-cover"
                      />
                    </span>
                    <span className="w-full truncate text-[10px] font-medium text-ink/90">
                      {ICON_LABELS[preset]}
                    </span>
                    {selected && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-gold text-bg"
                      >
                        <RiCheckLine className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = "";
                }}
              />
              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFile(file);
                }}
                className={[
                  "flex min-h-[72px] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-3 py-2.5 text-center transition-all cursor-pointer",
                  dragging
                    ? "border-gold bg-gold/10 scale-[1.01]"
                    : "border-line bg-surface hover:border-gold/55",
                ].join(" ")}
              >
                <RiUploadCloud2Line
                  className="h-5 w-5 text-gold"
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold text-ink">
                  {compressing
                    ? "Optimizing photo..."
                    : "Drop snack photo or tap to upload"}
                </span>
                <span className="text-[11px] text-muted">
                  {uploadMeta ?? "Auto-cropped & compressed to crisp 400px WebP"}
                </span>
              </motion.button>

              <input
                type="url"
                value={imageUrl && !imageUrl.startsWith("data:") ? imageUrl : ""}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  onChangeImageUrl(val || null);
                  setUploadMeta(null);
                  setUploadError(null);
                }}
                placeholder="Or paste https:// image URL"
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-gold"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <motion.button
                  type="button"
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                  onClick={() => void handleCopyPrompt()}
                  className={[
                    "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
                    promptCopied
                      ? "border-gold/55 bg-gold/12 text-gold"
                      : "border-line bg-surface text-ink/90 hover:border-gold/45 hover:bg-surface-elevated",
                  ].join(" ")}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {promptCopied ? (
                      <motion.span
                        key="copied"
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.14 }}
                        className="inline-flex items-center gap-1.5"
                      >
                        <RiCheckLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Prompt copied</span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.14 }}
                        className="inline-flex items-center gap-1.5"
                      >
                        <RiSparkling2Line className="h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                        <span>Copy AI photo prompt</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
                <span className="text-[11px] text-muted">
                  {itemName?.trim()
                    ? `Pre-filled for “${itemName.trim()}”`
                    : "Uses [ITEM] placeholder"}
                </span>
              </div>

              {uploadError && (
                <p role="alert" className="text-[11px] font-medium text-danger">
                  {uploadError}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

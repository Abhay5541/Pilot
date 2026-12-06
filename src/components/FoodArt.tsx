import * as React from "react";
import type { MenuItem } from "@/lib/types";

const IMAGE_MAP: Record<MenuItem["icon"], string> = {
  popcorn: "/images/popcorn.jpg",
  cola: "/images/cola.jpg",
  nachos: "/images/nachos.jpg",
  samosa: "/images/samosa.jpg",
  combo: "/images/combo.jpg",
};

export function FoodArt({
  icon,
  className = "h-full w-full",
}: {
  icon: MenuItem["icon"];
  className?: string;
}) {
  return (
    <img
      src={IMAGE_MAP[icon]}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className={[
        "h-full w-full rounded-[12px] object-cover",
        className,
      ].join(" ")}
    />
  );
}

"use client";

import * as React from "react";
import Image from "next/image";
import type { MenuItem } from "@/lib/types";

export const STUDIO_FOOD_IMAGES: Record<MenuItem["icon"], string> = {
  popcorn: "/images/popcorn.webp",
  caramel_popcorn: "/images/caramel-popcorn.webp",
  cola: "/images/cola.webp",
  masala_soda: "/images/masala-soda.webp",
  nachos: "/images/nachos.webp",
  samosa: "/images/samosa.webp",
  nuggets: "/images/nuggets.webp",
  chicken_popcorn: "/images/chicken-popcorn.webp",
  combo: "/images/combo.webp",
};

export function FoodArt({
  icon,
  imageUrl,
  className = "h-full w-full",
}: {
  icon: MenuItem["icon"];
  imageUrl?: string;
  className?: string;
}) {
  const [customFailed, setCustomFailed] = React.useState(false);

  React.useEffect(() => {
    setCustomFailed(false);
  }, [imageUrl]);

  const showCustom = Boolean(imageUrl && !customFailed);

  return (
    <span
      aria-hidden="true"
      className={`relative block overflow-hidden rounded-[12px] ${className}`}
    >
      {showCustom ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          onError={() => setCustomFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Image
          src={STUDIO_FOOD_IMAGES[icon]}
          alt=""
          fill
          loading="lazy"
          quality={75}
          sizes="(max-width: 640px) 180px, 240px"
          className="object-cover"
        />
      )}
    </span>
  );
}

"use client";

import * as React from "react";
import { motion, useReducedMotion, type PanInfo } from "motion/react";
import { formatRupees, type MenuItem } from "@/lib/types";
import { FoodArt } from "./FoodArt";

export interface ComboCarouselProps {
  combos: MenuItem[];
  onSelectCombo: (combo: MenuItem) => void;
}

function getCircularOffset(index: number, active: number, length: number): number {
  let diff = index - active;
  if (diff > length / 2) diff -= length;
  if (diff < -length / 2) diff += length;
  return diff;
}

/**
 * 3D Coverflow combo carousel showing previous/current/next slides with
 * depth projection, velocity-aware swipe, and calm auto-advance.
 */
export function ComboCarousel({ combos, onSelectCombo }: ComboCarouselProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  const count = combos.length;

  React.useEffect(() => {
    if (activeIndex >= count && count > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, count]);

  React.useEffect(() => {
    if (count <= 1 || paused || prefersReducedMotion) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 3000);
    return () => clearInterval(timer);
  }, [count, paused, prefersReducedMotion]);

  if (count === 0) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (count <= 1) return;
    if (info.offset.x < -40 || info.velocity.x < -280) {
      goNext();
    } else if (info.offset.x > 40 || info.velocity.x > 280) {
      goPrev();
    }
  };

  return (
    <div
      className="relative w-full select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Combo deals"
    >
      <motion.div
        drag={count > 1 ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragStart={() => setPaused(true)}
        onDragEnd={(e, info) => {
          handleDragEnd(e, info);
          setPaused(false);
        }}
        style={{ perspective: 1200, transformStyle: "preserve-3d" }}
        className="relative flex h-[176px] w-full items-center justify-center overflow-hidden touch-pan-y"
      >
        {combos.map((combo, index) => {
          const offset =
            count === 1 ? 0 : getCircularOffset(index, activeIndex, count);
          const isCenter = offset === 0;
          const isAdjacent = Math.abs(offset) === 1;
          const isVisible = isCenter || isAdjacent;

          const targetX =
            offset === 0
              ? "0%"
              : offset === -1
              ? "-82%"
              : offset === 1
              ? "82%"
              : offset > 0
              ? "145%"
              : "-145%";

          const targetScale = isCenter ? 1 : isAdjacent ? 0.92 : 0.84;
          const targetRotateY = prefersReducedMotion
            ? 0
            : isCenter
            ? 0
            : offset === -1
            ? 7
            : offset === 1
            ? -7
            : offset > 0
            ? -12
            : 12;

          return (
            <motion.button
              key={combo.id}
              type="button"
              tabIndex={isCenter ? 0 : -1}
              aria-hidden={!isVisible}
              aria-label={
                isCenter
                  ? `${combo.name}, ${formatRupees(combo.pricePaise)}. ${combo.isCombo ? "Customise and add" : "View details and add"}`
                  : `View ${combo.name}`
              }
              initial={false}
              animate={{
                x: targetX,
                scale: targetScale,
                rotateY: targetRotateY,
                opacity: isCenter ? 1 : isAdjacent ? 0.72 : 0,
                filter: isCenter
                  ? "blur(0px)"
                  : isAdjacent
                  ? "blur(0.6px)"
                  : "blur(2px)",
              }}
              whileTap={isCenter ? { scale: 0.98 } : undefined}
              transition={
                prefersReducedMotion
                  ? { duration: 0.18 }
                  : { type: "spring", bounce: 0, duration: 0.35 }
              }
              style={{
                zIndex: isCenter ? 20 : isAdjacent ? 10 : 0,
                transformStyle: "preserve-3d",
                pointerEvents: isVisible ? "auto" : "none",
              }}
              onClick={() => {
                if (isCenter) {
                  onSelectCombo(combo);
                } else if (offset === -1) {
                  goPrev();
                } else if (offset === 1) {
                  goNext();
                }
              }}
              className={[
                "absolute flex w-[76%] max-w-[440px] items-center justify-between gap-4 rounded-3xl border p-4 text-left text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
                isCenter
                  ? "depth-elevated border-gold/50 bg-surface-elevated"
                  : "depth-card border-line/70 bg-surface",
              ].join(" ")}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-block rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold">
                    {combo.savingsPaise
                      ? `Save ${formatRupees(combo.savingsPaise)}`
                      : combo.isCombo
                        ? "Combo deal"
                        : "Featured special"}
                  </span>
                  <span className="text-xs font-bold text-ink/90">
                    {formatRupees(combo.pricePaise)}
                  </span>
                </div>

                <h2 className="mt-1.5 line-clamp-2 font-display text-[18px] font-bold leading-[1.15] tracking-wide uppercase text-ink sm:text-[22px]">
                  {combo.name}
                </h2>

                <p className="mt-0.5 line-clamp-1 text-[12px] font-medium text-muted">
                  {combo.description ??
                    (combo.isCombo ? "Customise & add" : "Popular theatre pick")}
                </p>

                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-gold">
                  {combo.isCombo ? "Tap to customise ›" : "Tap to view & add ›"}
                </span>
              </div>

              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-line/60 sm:h-24 sm:w-24">
                <FoodArt icon={combo.icon} imageUrl={combo.imageUrl} />
              </div>
            </motion.button>
          );
        })}
      </motion.div>

      {count > 1 && (
        <div
          className="mt-2 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Combo slides"
        >
          {combos.map((combo, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={combo.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Show ${combo.name}`}
                onClick={() => setActiveIndex(idx)}
                className="flex h-6 min-w-6 items-center justify-center px-0.5 cursor-pointer"
              >
                <span
                  className={[
                    "h-1.5 rounded-full transition-all duration-300",
                    active ? "w-5 bg-gold" : "w-1.5 bg-line hover:bg-muted",
                  ].join(" ")}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

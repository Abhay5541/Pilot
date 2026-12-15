"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatRupees } from "@/lib/types";
import { cx } from "@/utils/cx";

export interface ScreenShareItem {
  label: string;
  orders: number;
  revenuePaise: number;
}

const SLICE_COLORS = [
  "var(--color-gold)",
  "var(--color-ok)",
  "var(--color-chart-2-active)",
  "var(--color-chart-9-active)",
  "var(--color-chart-neutral)",
];

/**
 * Compact Recharts donut showing revenue share across auditorium screens.
 */
export function ScreenDonutCard({
  items,
  title = "Revenue by screen",
  subtitle = "Share across active screens",
  className,
}: {
  items: ScreenShareItem[];
  title?: string;
  subtitle?: string;
  className?: string;
}) {
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);
  const totalRevenuePaise = items.reduce((sum, i) => sum + i.revenuePaise, 0);
  const totalOrders = items.reduce((sum, i) => sum + i.orders, 0);

  const activeItem =
    activeIndex !== null && activeIndex < items.length
      ? items[activeIndex]
      : null;

  const chartData =
    totalRevenuePaise > 0
      ? items.map((i) => ({
          name: i.label,
          value: Math.max(i.revenuePaise, 1),
          orders: i.orders,
          revenuePaise: i.revenuePaise,
        }))
      : [{ name: "No sales", value: 1, orders: 0, revenuePaise: 0 }];

  return (
    <section
      className={cx(
        "flex min-h-[344px] min-w-0 flex-col justify-between gap-4 rounded-2xl border border-white/[0.07] bg-background-secondary-default p-4 sm:h-[344px]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-body-medium text-text-secondary">{title}</p>
          <p className="mt-0.5 text-title-1-medium text-text-primary tabular-nums">
            {activeItem
              ? formatRupees(activeItem.revenuePaise)
              : formatRupees(totalRevenuePaise)}
          </p>
          <p className="text-body-2-medium text-text-tertiary">
            {activeItem
              ? `${activeItem.label} · ${activeItem.orders} order${activeItem.orders === 1 ? "" : "s"}`
              : `${totalOrders} order${totalOrders === 1 ? "" : "s"} · ${subtitle}`}
          </p>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0 sm:h-44 sm:w-44">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip content={() => null} />
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={74}
                paddingAngle={totalRevenuePaise > 0 ? 3 : 0}
                cornerRadius={6}
                stroke="none"
                isAnimationActive
                animationDuration={450}
                onMouseEnter={(_, idx) => {
                  if (totalRevenuePaise > 0) setActiveIndex(idx);
                }}
                onMouseLeave={() => setActiveIndex(null)}
              >
                {chartData.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={
                      totalRevenuePaise > 0
                        ? SLICE_COLORS[idx % SLICE_COLORS.length]
                        : "var(--color-chart-track)"
                    }
                    opacity={
                      activeIndex === null || activeIndex === idx ? 1 : 0.45
                    }
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-medium text-text-tertiary">
              {activeItem ? activeItem.label : "Total"}
            </span>
            <span className="text-sm font-bold text-text-primary tabular-nums">
              {activeItem && totalRevenuePaise > 0
                ? `${Math.round((activeItem.revenuePaise / totalRevenuePaise) * 100)}%`
                : formatRupees(totalRevenuePaise)}
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2">
          {items.length === 0 ? (
            <p className="text-xs text-text-tertiary">
              No screens configured yet.
            </p>
          ) : (
            items.slice(0, 5).map((item, idx) => {
              const pct =
                totalRevenuePaise > 0
                  ? Math.round((item.revenuePaise / totalRevenuePaise) * 100)
                  : 0;
              return (
                <div
                  key={item.label}
                  onMouseEnter={() => {
                    if (totalRevenuePaise > 0) setActiveIndex(idx);
                  }}
                  onMouseLeave={() => setActiveIndex(null)}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs transition-colors hover:bg-white/[0.04]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          SLICE_COLORS[idx % SLICE_COLORS.length],
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-text-primary">
                      {item.label}
                    </span>
                  </div>
                  <span className="shrink-0 tabular-nums text-text-secondary">
                    {pct}% · {formatRupees(item.revenuePaise)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}

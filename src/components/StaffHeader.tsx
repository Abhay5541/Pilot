import Link from "next/link";
import { THEATRE_CONFIG } from "@/lib/data";

export function StaffHeader({
  active = "board",
  right,
}: {
  active?: "board" | "inventory" | "search" | "uncollected" | "login";
  right?: string;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
      <div className="flex items-center gap-4">
        <Link
          href="/staff"
          className="font-display text-lg font-bold tracking-wide text-ink"
        >
          {THEATRE_CONFIG.name} · KITCHEN
        </Link>
        {active !== "login" && (
          <nav aria-label="Kitchen navigation" className="flex flex-wrap gap-1.5 text-xs">
            <Link
              href="/staff"
              className={[
                "inline-flex min-h-[36px] items-center rounded-lg px-3 font-semibold",
                active === "board"
                  ? "bg-gold text-bg"
                  : "text-muted hover:text-ink",
              ].join(" ")}
            >
              Orders
            </Link>
            <Link
              href="/staff/inventory"
              className={[
                "inline-flex min-h-[36px] items-center rounded-lg px-3 font-semibold",
                active === "inventory"
                  ? "bg-gold text-bg"
                  : "text-muted hover:text-ink",
              ].join(" ")}
            >
              Inventory
            </Link>
            <Link
              href="/staff/search"
              className={[
                "inline-flex min-h-[36px] items-center rounded-lg px-3 font-semibold",
                active === "search"
                  ? "bg-gold text-bg"
                  : "text-muted hover:text-ink",
              ].join(" ")}
            >
              Search
            </Link>
            <Link
              href="/staff/uncollected"
              className={[
                "inline-flex min-h-[36px] items-center rounded-lg px-3 font-semibold",
                active === "uncollected"
                  ? "bg-gold text-bg"
                  : "text-muted hover:text-ink",
              ].join(" ")}
            >
              Show ended
            </Link>
          </nav>
        )}
      </div>

      {right && <span className="text-xs text-muted">{right}</span>}
    </header>
  );
}

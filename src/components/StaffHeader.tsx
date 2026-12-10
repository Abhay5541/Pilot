"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useTheatreName } from "@/components/CartContext";

const STAFF_TABS = [
  { href: "/staff", key: "board", label: "Orders" },
  { href: "/staff/inventory", key: "inventory", label: "Inventory" },
  { href: "/staff/search", key: "search", label: "Collected" },
] as const;

type StaffTabKey = "board" | "inventory" | "search" | "uncollected" | "login";

const StaffHeaderContext = React.createContext<{
  setRight: (value?: string) => void;
} | null>(null);

export function StaffLayoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [right, setRight] = React.useState<string | undefined>(undefined);

  const active: StaffTabKey =
    pathname === "/staff/login"
      ? "login"
      : pathname?.startsWith("/staff/inventory")
        ? "inventory"
        : pathname?.startsWith("/staff/search")
          ? "search"
          : pathname?.startsWith("/staff/uncollected")
            ? "uncollected"
            : "board";

  const value = React.useMemo(() => ({ setRight }), []);

  return (
    <StaffHeaderContext.Provider value={value}>
      <StaffHeaderView active={active} right={right} />
      {children}
    </StaffHeaderContext.Provider>
  );
}

export function StaffHeader({
  active = "board",
  right,
}: {
  active?: StaffTabKey;
  right?: string;
}) {
  const ctx = React.useContext(StaffHeaderContext);

  React.useEffect(() => {
    if (!ctx) return;
    ctx.setRight(right);
  }, [ctx, right]);

  if (ctx) {
    return null;
  }

  return <StaffHeaderView active={active} right={right} />;
}

function StaffHeaderView({
  active = "board",
  right,
}: {
  active?: StaffTabKey;
  right?: string;
}) {
  const router = useRouter();
  const theatreName = useTheatreName();

  const handleLogout = async () => {
    await fetch("/api/logout", { method: "POST" });
    router.push("/staff/login");
  };
  return (
    <header className="w-full px-4 pt-3">
      <div className="glass-chrome mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/10 p-3 md:grid md:grid-cols-[1fr_auto_1fr]">
        <Link
          href="/staff"
          className="font-display text-lg font-bold tracking-wide text-ink md:justify-self-start"
        >
          {theatreName} · KITCHEN
        </Link>

        {active !== "login" ? (
          <nav
            aria-label="Kitchen navigation"
            className="order-3 flex w-full items-center justify-center gap-1 rounded-full border border-white/10 bg-bg/50 p-1 text-xs md:order-none md:w-auto"
          >
            {STAFF_TABS.map((tab) => {
              const isActive = active === tab.key;
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  className={[
                    "relative inline-flex min-h-[36px] flex-1 items-center justify-center rounded-full px-4 font-semibold transition-colors md:flex-none",
                    isActive ? "text-bg" : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  {isActive && (
                    <motion.span
                      layoutId="staff-nav-pill"
                      transition={{
                        type: "spring",
                        bounce: 0.12,
                        duration: 0.32,
                      }}
                      className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : (
          <div className="hidden md:block" />
        )}

        <div className="flex items-center gap-3 md:justify-self-end">
          {right && <span className="text-xs text-muted">{right}</span>}
          {active !== "login" && (
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] rounded-full border border-line px-3 text-xs font-semibold text-muted transition-all hover:border-gold/50 hover:text-ink active:scale-[0.97] cursor-pointer"
            >
              Log out
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

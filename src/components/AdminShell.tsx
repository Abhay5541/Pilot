"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  RiBarChartBoxLine,
  RiDashboardLine,
  RiMovie2Line,
  RiQrCodeLine,
  RiRefund2Line,
  RiRestaurantLine,
  RiSearchLine,
  RiSettings3Line,
  RiStore2Line,
} from "@remixicon/react";
import { motion, useReducedMotion } from "motion/react";
import { THEATRE_CONFIG } from "@/lib/data";
import { useTheatreName } from "@/components/CartContext";
import {
  CommandPalette,
  CommandPaletteItem,
  CommandPaletteSection,
} from "@/components/base/command-palette/command-palette";
import { Kbd } from "@/components/base/kbd/kbd";

const ADMIN_TABS = [
  { href: "/admin/dashboard", key: "dashboard", label: "Dashboard", icon: RiDashboardLine },
  { href: "/admin/menu", key: "menu", label: "Menu", icon: RiRestaurantLine },
  { href: "/admin/screens", key: "screens", label: "Screens", icon: RiMovie2Line },
  { href: "/admin/qr", key: "qr", label: "QR codes", icon: RiQrCodeLine },
  { href: "/admin/reports", key: "reports", label: "Reports", icon: RiBarChartBoxLine },
  { href: "/admin/uncollected", key: "uncollected", label: "Uncollected", icon: RiRefund2Line },
  { href: "/admin/settings", key: "settings", label: "Settings", icon: RiSettings3Line },
] as const;

const AdminLayoutContext = React.createContext(false);

export function AdminLayoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname === "/admin/login" || pathname === "/admin") {
    return <>{children}</>;
  }

  const active =
    ADMIN_TABS.find((t) => pathname?.startsWith(t.href))?.key ?? "dashboard";

  return (
    <AdminLayoutContext.Provider value={true}>
      <AdminShellView active={active}>{children}</AdminShellView>
    </AdminLayoutContext.Provider>
  );
}

export function AdminShell({
  active,
  children,
}: {
  active: (typeof ADMIN_TABS)[number]["key"];
  children: React.ReactNode;
}) {
  const insideLayout = React.useContext(AdminLayoutContext);
  if (insideLayout) {
    return <>{children}</>;
  }
  return <AdminShellView active={active}>{children}</AdminShellView>;
}

function AdminShellView({
  active,
  children,
}: {
  active: (typeof ADMIN_TABS)[number]["key"];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const theatreName = useTheatreName();
  const prefersReducedMotion = useReducedMotion();
  const [paletteOpen, setPaletteOpen] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-dvh bg-bg text-ink lg:grid lg:grid-cols-[220px_1fr]">
      <aside className="border-b border-line bg-surface p-5 lg:border-b-0 lg:border-r">
        <p className="font-display text-xl font-bold">{theatreName}</p>
        <p className="font-display text-sm text-muted">ADMIN</p>

        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="mt-4 flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl border border-line bg-bg/70 px-3 text-xs text-muted hover:border-gold/50 hover:text-ink cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <RiSearchLine className="size-3.5" aria-hidden />
            Quick jump
          </span>
          <Kbd>Ctrl K</Kbd>
        </button>

        <motion.nav
          layoutScroll
          aria-label="Admin navigation"
          className="mt-4 flex gap-1.5 overflow-x-auto lg:flex-col"
        >
          {ADMIN_TABS.map((tab) => {
            const isActive = active === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={[
                  "relative inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-4 text-sm transition-colors",
                  isActive
                    ? "font-bold text-bg"
                    : "font-medium text-muted hover:text-ink",
                ].join(" ")}
              >
                {isActive && (
                  <motion.span
                    layoutId="admin-nav-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: "spring", bounce: 0.12, duration: 0.32 }
                    }
                    className="absolute inset-0 rounded-xl bg-gold shadow-[0_6px_16px_-4px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </Link>
            );
          })}
        </motion.nav>
      </aside>
      <main className="p-5 lg:p-8">{children}</main>

      <CommandPalette isOpen={paletteOpen} onOpenChange={setPaletteOpen}>
        <CommandPaletteSection title="Admin">
          {ADMIN_TABS.map((tab) => (
            <CommandPaletteItem
              key={tab.key}
              id={tab.key}
              icon={tab.icon}
              onAction={() => router.push(tab.href)}
            >
              {tab.label}
            </CommandPaletteItem>
          ))}
        </CommandPaletteSection>
        <CommandPaletteSection title="Other portals">
          <CommandPaletteItem
            id="kitchen"
            icon={RiStore2Line}
            onAction={() => router.push("/staff")}
          >
            Kitchen Orders Board
          </CommandPaletteItem>
        </CommandPaletteSection>
      </CommandPalette>
    </div>
  );
}

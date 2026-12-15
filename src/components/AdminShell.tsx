"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  RiBarChartBoxFill,
  RiBarChartBoxLine,
  RiDashboardFill,
  RiDashboardLine,
  RiLogoutBoxRLine,
  RiMovie2Fill,
  RiMovie2Line,
  RiQrCodeFill,
  RiQrCodeLine,
  RiRefund2Fill,
  RiRefund2Line,
  RiRestaurantFill,
  RiRestaurantLine,
  RiSearchLine,
  RiSettings3Fill,
  RiSettings3Line,
  RiStore2Line,
} from "@remixicon/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { THEATRE_CONFIG } from "@/lib/types";
import { useTheatreName } from "@/components/CartContext";
import { BrandMark } from "@/components/BrandMark";
import {
  CommandPalette,
  CommandPaletteItem,
  CommandPaletteSection,
} from "@/components/base/command-palette/command-palette";
import { Kbd } from "@/components/base/kbd/kbd";

const ADMIN_TABS = [
  { href: "/admin/dashboard", key: "dashboard", label: "Dashboard", icon: RiDashboardLine, activeIcon: RiDashboardFill },
  { href: "/admin/screens", key: "screens", label: "Screens", icon: RiMovie2Line, activeIcon: RiMovie2Fill },
  { href: "/admin/menu", key: "menu", label: "Menu", icon: RiRestaurantLine, activeIcon: RiRestaurantFill },
  { href: "/admin/uncollected", key: "uncollected", label: "Refunds", icon: RiRefund2Line, activeIcon: RiRefund2Fill },
  { href: "/admin/reports", key: "reports", label: "Reports", icon: RiBarChartBoxLine, activeIcon: RiBarChartBoxFill },
  { href: "/admin/qr", key: "qr", label: "QR codes", icon: RiQrCodeLine, activeIcon: RiQrCodeFill },
  { href: "/admin/settings", key: "settings", label: "Settings", icon: RiSettings3Line, activeIcon: RiSettings3Fill },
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
  const [orderingPaused, setOrderingPaused] = React.useState(false);

  React.useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            settings?: { pauseAllOrdering?: boolean };
          };
          setOrderingPaused(Boolean(data.settings?.pauseAllOrdering));
        }
      } catch {
        // Ignore banner fetch errors
      }
    })();
    const onSettingsUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ pauseAllOrdering?: boolean }>).detail;
      if (typeof detail?.pauseAllOrdering === "boolean") {
        setOrderingPaused(detail.pauseAllOrdering);
      }
    };
    window.addEventListener("theatre-settings-updated", onSettingsUpdated);
    return () =>
      window.removeEventListener("theatre-settings-updated", onSettingsUpdated);
  }, []);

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
        <div className="flex items-start justify-between gap-2">
          <BrandMark
            theatreName={theatreName}
            roleBadge="ADMIN"
            description={
              ADMIN_TABS.find((t) => t.key === active)?.label ?? "Admin Console"
            }
            href="/admin/dashboard"
          />
          <button
            type="button"
            onClick={async () => {
              try {
                await fetch("/api/logout?role=admin", { method: "POST" });
              } catch {
                // Redirect even if logout request fails offline
              } finally {
                router.push("/admin/login");
              }
            }}
            aria-label="Sign out"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-bg/60 px-3.5 text-xs font-semibold text-muted transition-all hover:border-white/20 hover:text-ink active:scale-[0.97] lg:hidden cursor-pointer"
          >
            <RiLogoutBoxRLine className="size-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="mt-4 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-line bg-bg/70 px-3 text-xs text-muted hover:border-gold/50 hover:text-ink cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <RiSearchLine className="size-3.5" aria-hidden />
            Quick jump
          </span>
          <span className="hidden lg:inline-flex">
            <Kbd>Ctrl K</Kbd>
          </span>
        </button>

        <motion.nav
          layoutScroll
          aria-label="Admin navigation"
          className="mt-4 flex gap-1.5 overflow-x-auto lg:flex-col"
        >
          {ADMIN_TABS.map((tab) => {
            const isActive = active === tab.key;
            const Icon = isActive ? tab.activeIcon : tab.icon;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={[
                  "relative inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl px-4 text-sm transition-colors",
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
                <Icon className="relative z-10 size-4 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{tab.label}</span>
              </Link>
            );
          })}
        </motion.nav>

        <button
          type="button"
          onClick={async () => {
            try {
              await fetch("/api/logout?role=admin", { method: "POST" });
            } catch {
              // Redirect even if logout request fails offline
            } finally {
              router.push("/admin/login");
            }
          }}
          className="mt-4 hidden min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-white/10 bg-bg/60 px-3.5 text-xs font-semibold text-muted transition-all hover:border-white/20 hover:text-ink active:scale-[0.97] lg:flex cursor-pointer"
        >
          <RiLogoutBoxRLine className="size-4 shrink-0" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </aside>
      <main className="min-w-0 p-5 lg:p-8">
        <AnimatePresence initial={false}>
          {orderingPaused && (
            <motion.div
              key="admin-ordering-paused-banner"
              role="status"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ type: "spring", bounce: 0, duration: 0.24 }}
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/60 bg-danger/15 px-4 py-3 text-xs text-ink"
            >
              <span>
                <strong className="text-danger">All ordering is paused:</strong>{" "}
                Moviegoers scanning any screen QR see the closed screen until you
                resume ordering.
              </span>
              <Link
                href="/admin/settings"
                className="inline-flex min-h-[36px] items-center rounded-lg border border-danger/50 bg-bg/60 px-3 py-1.5 font-semibold text-ink transition-transform hover:border-danger active:scale-[0.97]"
              >
                Resume in Settings
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
        {children}
      </main>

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

import Link from "next/link";
import { THEATRE_CONFIG } from "@/lib/data";

const ADMIN_TABS = [
  { href: "/admin/menu", key: "menu", label: "Menu" },
  { href: "/admin/screens", key: "screens", label: "Screens" },
  { href: "/admin/qr", key: "qr", label: "QR codes" },
  { href: "/admin/settings", key: "settings", label: "Settings" },
  { href: "/admin/reports", key: "reports", label: "Reports" },
] as const;

export function AdminShell({
  active,
  children,
}: {
  active: (typeof ADMIN_TABS)[number]["key"];
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-bg text-ink lg:grid lg:grid-cols-[210px_1fr]">
      <aside className="border-b border-line bg-surface p-5 lg:border-b-0 lg:border-r">
        <p className="font-display text-xl font-bold">{THEATRE_CONFIG.name}</p>
        <p className="font-display text-sm text-muted">ADMIN</p>
        <nav
          aria-label="Admin navigation"
          className="mt-5 flex gap-2 overflow-x-auto lg:flex-col"
        >
          {ADMIN_TABS.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              className={[
                "inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-4 text-sm",
                active === tab.key
                  ? "bg-gold font-bold text-bg"
                  : "text-muted hover:text-ink",
              ].join(" ")}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="p-5 lg:p-8">{children}</main>
    </div>
  );
}

import { AdminLayoutProvider } from "@/components/AdminShell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminLayoutProvider>{children}</AdminLayoutProvider>;
}

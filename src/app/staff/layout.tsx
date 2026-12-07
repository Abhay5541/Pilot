import { StaffLayoutProvider } from "@/components/StaffHeader";

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StaffLayoutProvider>{children}</StaffLayoutProvider>;
}

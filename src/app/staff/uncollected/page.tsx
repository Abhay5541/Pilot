import { redirect } from "next/navigation";

export default function StaffUncollectedRedirectPage() {
  redirect("/admin/uncollected");
}

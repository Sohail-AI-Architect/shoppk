import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: { default: "ShopPK Admin", template: "%s | ShopPK Admin" },
};

// Role-based access control: every /admin route requires an ADMIN session.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin("/admin");
  return <AdminShell adminName={admin.name}>{children}</AdminShell>;
}

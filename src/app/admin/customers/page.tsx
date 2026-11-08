import Link from "next/link";
import { Search, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getAdminCustomers } from "@/server/queries/admin";
import { formatPrice } from "@/lib/money";
import { Input, Select, Button, Badge } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Customers" };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/customers");
  const params = await searchParams;

  const page = Number(params.page ?? 1) || 1;
  const role = params.role === "ADMIN" || params.role === "CUSTOMER" ? params.role : undefined;
  const q = typeof params.q === "string" && params.q.trim() !== "" ? params.q.trim() : undefined;

  const result = await getAdminCustomers({ q, role, page, perPage: 20 });

  // Role filtering is applied server-side (getAdminCustomers) so counts,
  // pagination and the table all operate on the same filtered set.
  const items = result.items;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Customers</h1>
        <p className="mt-1 text-sm text-zinc-500">{result.total} account(s) registered.</p>
      </div>

      <form className="flex flex-wrap gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input name="q" placeholder="Search name, email or phone" defaultValue={q ?? ""} className="pl-9" />
        </div>
        <Select name="role" defaultValue={role ?? ""} className="w-40">
          <option value="">All roles</option>
          <option value="CUSTOMER">Customers</option>
          <option value="ADMIN">Admins</option>
        </Select>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Orders</th>
              <th className="px-4 py-3">Lifetime spend</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {items.map((u) => (
              <tr key={u.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-600">
                      {(u.name ?? u.email).slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-medium text-zinc-800">{u.name}</p>
                      <p className="text-xs text-zinc-400">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-zinc-600">{u.phone ?? "-"}</td>
                <td className="px-4 py-3">{u.orderCount}</td>
                <td className="px-4 py-3 font-semibold text-zinc-900">{formatPrice(u.lifetimeSpend)}</td>
                <td className="px-4 py-3 text-xs text-zinc-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  {u.role === "ADMIN" ? (
                    <Badge tone="brand" className="gap-1">
                      <ShieldCheck className="h-3 w-3" /> ADMIN
                    </Badge>
                  ) : (
                    <Badge tone="default">CUSTOMER</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {items.length === 0 && <p className="py-12 text-center text-sm text-zinc-400">No customers found.</p>}
      </div>

      {result.totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 text-sm">
          {Array.from({ length: result.totalPages }, (_, i) => i + 1).map((n) => {
            const sp = new URLSearchParams();
            if (q) sp.set("q", q);
            if (role) sp.set("role", role);
            sp.set("page", String(n));
            return (
              <Link
                key={n}
                href={`/admin/customers?${sp.toString()}`}
                className={`rounded-md px-3 py-1.5 ${n === page ? "bg-brand-600 text-white" : "bg-white text-zinc-700 hover:bg-zinc-100"}`}
              >
                {n}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

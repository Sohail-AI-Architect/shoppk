import Link from "next/link";
import { Search } from "lucide-react";
import { OrderStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/session";
import { getAdminOrders } from "@/server/queries/admin";
import { formatPrice } from "@/lib/money";
import { Input, Button, Badge } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Orders" };

const statuses: (OrderStatus | "ALL")[] = ["ALL", "PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"];

const tone: Record<string, "success" | "warning" | "danger" | "info" | "brand"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PACKED: "info",
  SHIPPED: "brand",
  DELIVERED: "success",
  CANCELLED: "danger",
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/orders");
  const params = await searchParams;

  const page = Number(params.page ?? 1) || 1;
  const status = typeof params.status === "string" && statuses.includes(params.status as OrderStatus | "ALL") ? params.status : "ALL";
  const q = typeof params.q === "string" && params.q.trim() !== "" ? params.q.trim() : undefined;

  const result = await getAdminOrders({
    status: status === "ALL" ? undefined : (status as OrderStatus),
    q,
    page,
    perPage: 20,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Orders</h1>
        <p className="mt-1 text-sm text-zinc-500">{result.total} order(s) matching.</p>
      </div>

      {/* Status chips */}
      <div className="flex flex-wrap gap-2">
        {statuses.map((s) => {
          const count = s === "ALL" ? result.total : (result.statusCounts.find((c) => c.status === s)?.count ?? 0);
          const href = `/admin/orders?${new URLSearchParams({ status: s, ...(q ? { q } : {}) }).toString()}`;
          return (
            <Link
              key={s}
              href={href}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                status === s ? "bg-brand-600 text-white" : "bg-white text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {s.toLowerCase()} <span className="text-xs opacity-70">({count})</span>
            </Link>
          );
        })}
      </div>

      <form className="flex flex-wrap gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <input type="hidden" name="status" value={status} />
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input name="q" placeholder="Order number, customer name / email / phone" defaultValue={q ?? ""} className="pl-9" />
        </div>
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[880px] text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {result.items.map((o) => (
              <tr key={o.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold text-brand-600 hover:underline">
                    {o.orderNumber}
                  </Link>
                  <p className="text-xs text-zinc-400">{new Date(o.createdAt).toLocaleDateString()}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-zinc-700">{o.shippingName}</p>
                  <p className="text-xs text-zinc-400">{o.user.email}</p>
                </td>
                <td className="px-4 py-3 text-zinc-600">{o.items.reduce((a, i) => a + i.quantity, 0)}</td>
                <td className="px-4 py-3">
                  <Badge tone={o.payment?.status === "PAID" ? "success" : o.payment?.status === "REFUNDED" ? "warning" : "info"}>
                    {o.payment?.method ?? "COD"} · {o.payment?.status ?? "PENDING"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={tone[o.status] ?? "default"}>{o.status}</Badge>
                </td>
                <td className="px-4 py-3 text-right font-bold text-zinc-900">{formatPrice(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {result.items.length === 0 && <p className="py-12 text-center text-sm text-zinc-400">No orders found.</p>}
      </div>

      {result.totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 text-sm">
          {Array.from({ length: result.totalPages }, (_, i) => i + 1).map((n) => {
            const sp = new URLSearchParams({ status, ...(q ? { q } : {}) });
            sp.set("page", String(n));
            return (
              <Link
                key={n}
                href={`/admin/orders?${sp.toString()}`}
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

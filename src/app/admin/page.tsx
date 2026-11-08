import Link from "next/link";
import {
  ShoppingBag,
  Wallet,
  Users,
  Package,
  ArrowRight,
  TriangleAlert,
} from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getDashboardStats } from "@/server/queries/admin";
import { formatPrice } from "@/lib/money";
import { Badge } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

const statusTone: Record<string, "success" | "warning" | "danger" | "info" | "brand" | "default"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PACKED: "info",
  SHIPPED: "brand",
  DELIVERED: "success",
  CANCELLED: "danger",
};

export default async function AdminDashboardPage() {
  await requireAdmin("/admin");
  const stats = await getDashboardStats();

  const cards = [
    { label: "Revenue (30d)", value: formatPrice(stats.totalRevenue), icon: Wallet, tint: "bg-brand-50 text-brand-600" },
    { label: "Orders", value: stats.orderCount.toLocaleString(), icon: ShoppingBag, tint: "bg-blue-50 text-blue-600" },
    { label: "Customers", value: stats.customerCount.toLocaleString(), icon: Users, tint: "bg-emerald-50 text-emerald-600" },
    {
      label: "Active products",
      value: `${stats.activeProducts}/${stats.productCount}`,
      icon: Package,
      tint: "bg-violet-50 text-violet-600",
    },
  ];

  const maxDaily = Math.max(1, ...stats.daily.map((d) => d.revenue));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">Overview of your marketplace performance.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tint }) => (
          <div key={label} className="rounded-xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${tint}`}>
                <Icon className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-4 text-2xl font-bold text-zinc-900">{value}</p>
            <p className="mt-1 text-xs text-zinc-500">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue chart */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-zinc-900">Revenue - last 30 days</h2>
            <Link href="/admin/analytics" className="text-xs font-medium text-brand-600 hover:underline">
              Full analytics
            </Link>
          </div>
          {stats.daily.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-400">No revenue data yet.</p>
          ) : (
            <div className="flex h-40 items-end gap-1">
              {stats.daily.map((d) => (
                <div key={d.day} className="group relative flex-1" title={`${d.day}: Rs ${d.revenue.toLocaleString()}`}>
                  <div
                    className="w-full rounded-t bg-brand-500/80 transition-colors group-hover:bg-brand-600"
                    style={{ height: `${Math.max(4, (d.revenue / maxDaily) * 150)}px` }}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Order statuses */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-4 font-bold text-zinc-900">Orders by status</h2>
          <ul className="space-y-3">
            {Object.keys(statusTone).map((status) => {
              const found = stats.statusCounts.find((s) => s.status === status);
              const count = found?.count ?? 0;
              const total = Math.max(1, stats.statusCounts.reduce((a, s) => a + s.count, 0));
              return (
                <li key={status}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <Badge tone={statusTone[status]}>{status}</Badge>
                    <span className="font-semibold text-zinc-700">{count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-zinc-800"
                      style={{ width: `${(count / total) * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent orders */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-zinc-900">Recent orders</h2>
            <Link href="/admin/orders" className="text-xs font-medium text-brand-600 hover:underline">
              View all
            </Link>
          </div>
          {stats.recentOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-400">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {stats.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="flex items-center justify-between py-3 text-sm hover:bg-zinc-50"
                  >
                    <div>
                      <p className="font-semibold text-zinc-800">{o.orderNumber}</p>
                      <p className="text-xs text-zinc-400">{o.userName} · {o.method}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={statusTone[o.status] ?? "default"}>{o.status}</Badge>
                      <span className="font-semibold text-zinc-900">{formatPrice(o.total)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Top products + low stock */}
        <div className="space-y-6">
          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 font-bold text-zinc-900">Top selling products</h2>
            <ul className="space-y-2 text-sm">
              {stats.topProducts.map((p) => (
                <li key={p.productId} className="flex items-center justify-between">
                  <Link href={`/admin/products/${p.productId}`} className="truncate font-medium text-zinc-700 hover:text-brand-600">
                    {p.name}
                  </Link>
                  <span className="ml-3 shrink-0 text-xs text-zinc-400">{p.units} sold</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-amber-200 bg-white p-5">
            <h2 className="mb-3 flex items-center gap-2 font-bold text-zinc-900">
              <TriangleAlert className="h-4 w-4 text-amber-500" /> Low stock alerts
            </h2>
            {stats.lowStock.length === 0 ? (
              <p className="py-2 text-sm text-zinc-400">All good - no low stock products.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {stats.lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between">
                    <Link href={`/admin/products/${p.id}`} className="truncate font-medium text-zinc-700 hover:text-brand-600">
                      {p.name}
                    </Link>
                    <Badge tone="danger">{p.stock} left</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/admin/products/new" className={buttonVariants({ variant: "default" })}>
          Add product <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/admin/coupons" className={buttonVariants({ variant: "outline" })}>
          Create coupon
        </Link>
      </div>
    </div>
  );
}

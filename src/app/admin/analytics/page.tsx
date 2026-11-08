import { Wallet, ShoppingBag, Truck, CheckCircle2, XCircle, CreditCard } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getSalesAnalytics, getDashboardStats } from "@/server/queries/admin";
import { formatPrice } from "@/lib/money";
import { Badge } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

export default async function AdminAnalyticsPage() {
  await requireAdmin("/admin/analytics");
  const [analytics, stats] = await Promise.all([getSalesAnalytics(), getDashboardStats()]);

  const cards = [
    { label: "Revenue (90d)", value: formatPrice(analytics.ninetyDayRevenue), icon: Wallet },
    { label: "Orders (90d)", value: analytics.ninetyDayOrders.toLocaleString(), icon: ShoppingBag },
    { label: "Avg order value", value: formatPrice(analytics.avgOrderValue), icon: CreditCard },
    { label: "To ship", value: analytics.toShip.toLocaleString(), icon: Truck },
    { label: "Delivered", value: analytics.delivered.toLocaleString(), icon: CheckCircle2 },
    { label: "Cancelled", value: analytics.cancelled.toLocaleString(), icon: XCircle },
  ];

  const maxCategoryRevenue = Math.max(1, ...stats.topCategories.map((c) => c.revenue));
  const maxDaily = Math.max(1, ...stats.daily.map((d) => d.revenue));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Sales analytics</h1>
        <p className="mt-1 text-sm text-zinc-500">Business metrics across orders, payments and products.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xl font-bold text-zinc-900">{value}</p>
              <p className="text-xs text-zinc-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="mb-4 font-bold text-zinc-900">Daily revenue (last 30 days)</h2>
        {stats.daily.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-400">No data yet.</p>
        ) : (
          <div className="flex h-48 items-end gap-1">
            {stats.daily.map((d) => (
              <div key={d.day} className="group relative flex-1" title={`${d.day}: Rs ${d.revenue.toLocaleString()} (${d.orders} orders)`}>
                <div
                  className="w-full rounded-t bg-brand-500/80 transition-colors group-hover:bg-brand-600"
                  style={{ height: `${Math.max(4, (d.revenue / maxDaily) * 180)}px` }}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-4 font-bold text-zinc-900">Revenue by category</h2>
          {stats.topCategories.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-400">No sales yet.</p>
          ) : (
            <ul className="space-y-4">
              {stats.topCategories.map((c) => (
                <li key={c.name}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-zinc-700">{c.name}</span>
                    <span className="text-xs text-zinc-500">{formatPrice(c.revenue)} · {c.units} units</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${(c.revenue / maxCategoryRevenue) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-4 font-bold text-zinc-900">Payments breakdown</h2>
          {analytics.payments.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-400">No payments yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-zinc-400">
                  <th className="pb-2">Method</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Count</th>
                  <th className="pb-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {analytics.payments.map((p, i) => (
                  <tr key={`${p.method}-${p.status}-${i}`}>
                    <td className="py-2 font-medium">{p.method}</td>
                    <td className="py-2">
                      <Badge tone={p.status === "PAID" ? "success" : p.status === "REFUNDED" ? "warning" : p.status === "FAILED" ? "danger" : "info"}>
                        {p.status}
                      </Badge>
                    </td>
                    <td className="py-2 text-right">{p.count}</td>
                    <td className="py-2 text-right font-semibold">{formatPrice(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}

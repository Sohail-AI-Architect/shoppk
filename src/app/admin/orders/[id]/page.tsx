import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getAdminOrderById } from "@/server/queries/admin";
import { formatPrice } from "@/lib/money";
import { Badge } from "@/components/ui/form";
import { OrderStatusForm } from "@/components/admin/order-status-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order detail" };

const timelineTone: Record<string, "success" | "warning" | "danger" | "info" | "brand"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PACKED: "info",
  SHIPPED: "brand",
  DELIVERED: "success",
  CANCELLED: "danger",
};

type Snapshot = {
  line1?: string;
  line2?: string | null;
  city?: string;
  province?: string;
  postalCode?: string | null;
  label?: string;
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin("/admin/orders");
  const { id } = await params;
  const order = await getAdminOrderById(id);
  if (!order) notFound();

  const address = order.addressSnapshot as unknown as Snapshot;
  const timeline = (order.statusTimeline as unknown as { status: string; at: string; note?: string; by?: string }[]) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="mb-2 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-brand-600">
            <ArrowLeft className="h-4 w-4" /> All orders
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Placed {new Date(order.createdAt).toLocaleString()} · by {order.user.name ?? order.user.email}
          </p>
        </div>
        <Badge tone={timelineTone[order.status] ?? "default"}>{order.status}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Items */}
          <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <h2 className="border-b border-zinc-200 px-5 py-4 font-bold text-zinc-900">Items</h2>
            <ul className="divide-y divide-zinc-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-4">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.imageUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
                  ) : (
                    <div className="h-14 w-14 rounded-lg bg-zinc-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${item.product?.slug ?? ""}`} className="truncate font-medium text-zinc-800 hover:text-brand-600">
                      {item.name}
                    </Link>
                    {item.variantName && <p className="text-xs text-zinc-400">{item.variantName}</p>}
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold text-zinc-900">{formatPrice(item.lineTotal)}</p>
                    <p className="text-xs text-zinc-400">{formatPrice(item.unitPrice)} × {item.quantity}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-1.5 border-t border-zinc-200 bg-zinc-50 px-5 py-4 text-sm">
              <div className="flex justify-between text-zinc-600"><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
              <div className="flex justify-between text-zinc-600"><span>Shipping</span><span>{order.shipping === 0 ? "Free" : formatPrice(order.shipping)}</span></div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</span>
                  <span>-{formatPrice(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold text-zinc-900">
                <span>Total</span><span>{formatPrice(order.total)}</span>
              </div>
            </div>
          </section>

          {/* Timeline */}
          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-4 font-bold text-zinc-900">Status timeline</h2>
            <ol className="space-y-4">
              {[...timeline].reverse().map((entry, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className={`mt-1 flex h-3 w-3 rounded-full ${entry.status === "CANCELLED" ? "bg-red-500" : entry.status === "DELIVERED" ? "bg-emerald-500" : "bg-brand-500"}`} />
                  <div>
                    <p className="font-semibold text-zinc-800">{entry.status}</p>
                    <p className="text-xs text-zinc-400">
                      {new Date(entry.at).toLocaleString()}
                      {entry.by ? ` · by ${entry.by}` : ""}
                    </p>
                    {entry.note && <p className="mt-0.5 text-xs text-zinc-600">{entry.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 flex items-center justify-between font-bold text-zinc-900">
              Update status
              <Badge tone={order.payment?.method === "STRIPE" ? "info" : "brand"}>{order.payment?.method ?? "COD"}</Badge>
            </h2>
            <OrderStatusForm orderId={order.id} current={order.status} />
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 font-bold text-zinc-900">Delivery address</h2>
            <div className="space-y-1 text-sm text-zinc-600">
              <p className="font-semibold text-zinc-800">{order.shippingName}</p>
              <p>{order.shippingPhone}</p>
              <p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</p>
              <p>{address.city}, {address.province} {address.postalCode ?? ""}</p>
              <p className="pt-1 text-xs text-zinc-400">Label: {address.label ?? "Home"}</p>
            </div>
            {order.notes && (
              <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Note: {order.notes}</p>
            )}
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-3 font-bold text-zinc-900">Customer</h2>
            <div className="space-y-1 text-sm text-zinc-600">
              <p className="font-medium text-zinc-800">{order.user.name}</p>
              <p>{order.user.email}</p>
              {order.user.phone && <p>{order.user.phone}</p>}
            </div>
          </section>

          {order.payment && (
            <section className="rounded-xl border border-zinc-200 bg-white p-5">
              <h2 className="mb-3 font-bold text-zinc-900">Payment</h2>
              <div className="space-y-1 text-sm text-zinc-600">
                <p>Method: <strong>{order.payment.method}</strong></p>
                <p>Status: <Badge tone={order.payment.status === "PAID" ? "success" : order.payment.status === "REFUNDED" ? "warning" : order.payment.status === "FAILED" ? "danger" : "info"}>{order.payment.status}</Badge></p>
                <p>Amount: {formatPrice(order.payment.amount)}</p>
                {order.payment.reference && <p className="truncate text-xs text-zinc-400">Ref: {order.payment.reference}</p>}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

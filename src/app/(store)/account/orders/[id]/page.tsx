import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { toNumber, formatPrice } from "@/lib/money";
import { Badge } from "@/components/ui/form";
import { CancelOrderButton } from "@/components/store/cancel-order-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order detail", robots: { index: false, follow: false } };

const tone: Record<string, "success" | "warning" | "danger" | "info" | "brand"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PACKED: "info",
  SHIPPED: "brand",
  DELIVERED: "success",
  CANCELLED: "danger",
};

const paymentTone: Record<string, "success" | "warning" | "danger" | "info" | "brand"> = {
  PENDING: "warning",
  PAID: "success",
  REFUNDED: "info",
  CANCELLED: "danger",
};

const stepOrder = ["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] as const;

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser("/account/orders");

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, payment: true },
  });
  if (!order || order.userId !== user.id) notFound();

  const address = (order.addressSnapshot ?? {}) as {
    label?: string;
    recipientName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    houseNumber?: string;
    area?: string;
    block?: string;
    city?: string;
    district?: string;
    province?: string;
    postalCode?: string;
    country?: string;
    latitude?: number | null;
    longitude?: number | null;
  };

  const timeline = Array.isArray(order.statusTimeline)
    ? (order.statusTimeline as { status: string; at: string; note?: string }[])
    : [];
  const currentIdx = stepOrder.indexOf(order.status as (typeof stepOrder)[number]);
  const canCancel = order.status === "PENDING" || order.status === "CONFIRMED";
  const hasCoords = typeof address.latitude === "number" && typeof address.longitude === "number";

  const lines: Array<{ label: string; value: string; strong?: boolean }> = [
    { label: "Subtotal", value: formatPrice(toNumber(order.subtotal)) },
    ...(toNumber(order.discount) > 0
      ? [
          {
            label: `Discount${order.couponCode ? ` (${order.couponCode})` : ""}`,
            value: `-${formatPrice(toNumber(order.discount))}`,
          },
        ]
      : []),
    { label: "Delivery", value: formatPrice(toNumber(order.shipping)) },
    { label: "Total", value: formatPrice(toNumber(order.total)), strong: true },
  ];

  return (
    <div className="container-page py-6">
      <Link href="/account/orders" className="mb-4 inline-block text-sm text-zinc-500 hover:text-brand-600">
        ← My orders
      </Link>

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-6 py-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">{order.orderNumber}</h1>
          <p className="text-sm text-zinc-500">Placed {new Date(order.createdAt).toLocaleString()}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={tone[order.status] ?? "default"}>{order.status}</Badge>
          {order.payment && (
            <Badge tone={paymentTone[order.payment.status] ?? "default"}>
              {order.payment.method} · {order.payment.status}
            </Badge>
          )}
          {canCancel && <CancelOrderButton orderId={order.id} />}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left column: items + status timeline */}
        <div className="space-y-6">
          <div className="rounded-xl border border-zinc-200 bg-white">
            <h2 className="border-b border-zinc-100 px-6 py-4 text-base font-semibold text-zinc-900">
              Items ({order.items.length})
            </h2>
            <ul className="divide-y divide-zinc-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-6 py-4">
                  {item.imageUrl ? (
                    <Image
                      src={item.imageUrl}
                      alt=""
                      width={64}
                      height={64}
                      className="h-16 w-16 shrink-0 rounded-lg border border-zinc-200 object-cover"
                    />
                  ) : (
                    <div className="h-16 w-16 shrink-0 rounded-lg bg-zinc-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/product/${item.productId}`}
                      className="text-sm font-semibold text-zinc-900 hover:text-brand-600"
                    >
                      {item.name}
                    </Link>
                    {item.variantName && <p className="text-xs text-zinc-500">{item.variantName}</p>}
                    <p className="text-xs text-zinc-400">
                      {item.quantity} × {formatPrice(toNumber(item.unitPrice))}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-zinc-900">{formatPrice(toNumber(item.lineTotal))}</p>
                </li>
              ))}
            </ul>
            <div className="space-y-1 border-t border-zinc-100 px-6 py-4 text-sm">
              {lines.map((l) => (
                <div key={l.label} className={l.strong ? "flex justify-between font-bold text-zinc-900" : "flex justify-between text-zinc-600"}>
                  <span>{l.label}</span>
                  <span>{l.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white">
            <h2 className="border-b border-zinc-100 px-6 py-4 text-base font-semibold text-zinc-900">Status timeline</h2>
            <ol className="space-y-3 px-6 py-4">
              {timeline.length === 0 ? (
                <li className="text-sm text-zinc-400">No updates yet.</li>
              ) : (
                timeline.map((t, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <Badge tone={tone[t.status] ?? "default"}>{t.status}</Badge>
                    <span className="text-zinc-500">
                      {new Date(t.at).toLocaleString()}
                      {t.note ? ` · ${t.note}` : ""}
                    </span>
                  </li>
                ))
              )}
              {order.status !== "CANCELLED" && currentIdx >= 0 && currentIdx < stepOrder.length - 1 && (
                <li className="flex items-center gap-3 text-xs text-zinc-400">
                  <span>Next: {stepOrder[currentIdx + 1]}</span>
                </li>
              )}
            </ol>
          </div>
        </div>

        {/* Right column: delivery + payment */}
        <div className="space-y-6">
          <div className="rounded-xl border border-zinc-200 bg-white">
            <h2 className="border-b border-zinc-100 px-6 py-4 text-base font-semibold text-zinc-900">Delivery</h2>
            <div className="space-y-1 px-6 py-4 text-sm">
              <p className="font-semibold text-zinc-900">{order.shippingName}</p>
              {address.label && <p className="text-zinc-500">Label: {address.label}</p>}
              <p className="text-zinc-600">{order.shippingPhone}</p>
              <p className="text-zinc-600">
                {[
                  address.houseNumber,
                  address.line1,
                  address.line2,
                  address.area,
                  address.block,
                  address.city,
                  address.province,
                  address.postalCode,
                  address.country,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {hasCoords && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${address.latitude}&mlon=${address.longitude}#map=17/${address.latitude}/${address.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-semibold text-brand-600 hover:underline"
                >
                  📍 View on map ({Number(address.latitude).toFixed(5)}, {Number(address.longitude).toFixed(5)})
                </a>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white">
            <h2 className="border-b border-zinc-100 px-6 py-4 text-base font-semibold text-zinc-900">Payment</h2>
            <div className="px-6 py-4 text-sm text-zinc-600">
              {order.payment ? (
                <>
                  <p>Method: {order.payment.method}</p>
                  <p>Status: {order.payment.status}</p>
                  <p>Amount: {formatPrice(toNumber(order.payment.amount))}</p>
                </>
              ) : (
                <p>No payment record.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import Image from "next/image";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { toNumber, formatPrice } from "@/lib/money";
import { Badge, Input, Button } from "@/components/ui/form";
import { Pagination } from "@/components/store/pagination";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Orders", robots: { index: false, follow: false } };

const tone: Record<string, "success" | "warning" | "danger" | "info" | "brand"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PACKED: "info",
  SHIPPED: "brand",
  DELIVERED: "success",
  CANCELLED: "danger",
};

export default async function AccountOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/account/orders");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const q = typeof params.q === "string" && params.q.trim() !== "" ? params.q.trim() : null;
  const perPage = 10;

  const otherFilters = {
    ...(q ? { orderNumber: { contains: q, mode: "insensitive" as const } } : {}),
  };

  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where: {
        userId: user.id,
        ...otherFilters,
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      include: {
        items: { take: 3 },
        // Real item count per order - the +more chip must compare against the
        // TOTAL number of items, not the truncated take(3) list length.
        _count: { select: { items: true } },
      },
    }),
    prisma.order.count({
      where: {
        userId: user.id,
        ...otherFilters,
      },
    }),
  ]);

  return (
    <div className="container-page py-6">
      <h1 className="mb-2 text-2xl font-bold text-zinc-900">My Orders</h1>
      <p className="mb-6 text-sm text-zinc-500">Track and manage your orders.</p>

      <form className="mb-6 flex max-w-md gap-2">
        <Input name="q" placeholder="Search by order number" defaultValue={q ?? ""} />
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center">
          <p className="text-sm text-zinc-400">No orders found.</p>
          <Link href="/products" className="mt-4 inline-block text-sm font-semibold text-brand-600 hover:underline">
            Start shopping →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="rounded-xl border border-zinc-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-3 text-sm">
                <div>
                  <Link href={`/account/orders/${order.id}`} className="font-bold text-zinc-900 hover:text-brand-600">
                    {order.orderNumber}
                  </Link>
                  <p className="text-xs text-zinc-400">
                    Placed {new Date(order.createdAt).toLocaleDateString()} · {formatPrice(toNumber(order.total))}
                  </p>
                </div>
                <Badge tone={tone[order.status] ?? "default"}>{order.status}</Badge>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <div className="flex gap-2">
                  {order.items.map((item) =>
                    item.imageUrl ? (
                      <Image
                        key={item.id}
                        src={item.imageUrl}
                        alt=""
                        width={56}
                        height={56}
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                    ) : (
                      <div key={item.id} className="h-14 w-14 rounded-lg bg-zinc-100" />
                    )
                  )}
                  {order._count.items > 3 && (
                    <span className="grid h-14 place-items-center text-xs text-zinc-400">+{order._count.items - 3} more</span>
                  )}
                </div>
                <Link
                  href={`/account/orders/${order.id}`}
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  View details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8">
        <Pagination page={page} totalPages={Math.max(1, Math.ceil(total / perPage))} basePath="/account/orders" />
      </div>
    </div>
  );
}

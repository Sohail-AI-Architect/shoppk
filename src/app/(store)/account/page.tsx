import Link from "next/link";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/money";
import { ProfileForm } from "@/components/store/profile-form";
import { Badge } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { Package, MapPin, Heart } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = { title: "My Account", robots: { index: false, follow: false } };

export default async function AccountPage() {
  const user = await requireUser("/account");

  const [orderStats, addressCount, wishlistCount, recentOrders] = await Promise.all([
    prisma.order.aggregate({ where: { userId: user.id, status: { not: "CANCELLED" } }, _count: { id: true } }),
    prisma.address.count({ where: { userId: user.id } }),
    prisma.wishlist.findUnique({
      where: { userId: user.id },
      include: { _count: { select: { items: true } } },
    }),
    prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 4,
      include: { items: { take: 2 } },
    }),
  ]);

  const quickLinks = [
    { href: "/account/orders", label: "My Orders", sub: `${orderStats._count.id} order(s)`, icon: Package },
    { href: "/account/addresses", label: "Addresses", sub: `${addressCount} saved`, icon: MapPin },
    { href: "/wishlist", label: "Wishlist", sub: `${wishlistCount?._count.items ?? 0} item(s)`, icon: Heart },
  ];

  return (
    <div className="container-page py-6">
      <h1 className="mb-6 text-2xl font-bold text-zinc-900">My Account</h1>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-3">
          {quickLinks.map(({ href, label, sub, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-4 transition-all hover:border-brand-300 hover:shadow-sm"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-zinc-900">{label}</p>
                <p className="text-xs text-zinc-400">{sub}</p>
              </div>
            </Link>
          ))}
          {user.role === "ADMIN" && (
            <Link href="/admin" className={buttonVariants({ variant: "secondary", className: "w-full" })}>
              Admin Dashboard
            </Link>
          )}
        </div>

        <div className="space-y-6">
          <ProfileForm name={user.name} phone={user.phone ?? null} email={user.email} />

          <section className="rounded-xl border border-zinc-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-zinc-900">Recent Orders</h2>
              <Link href="/account/orders" className="text-sm font-medium text-brand-600 hover:underline">
                View all
              </Link>
            </div>
            {recentOrders.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-400">No orders yet.</p>
            ) : (
              <ul className="space-y-3">
                {recentOrders.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/account/orders/${o.id}`}
                      className="flex items-center justify-between rounded-lg border border-zinc-100 p-3 hover:border-brand-300"
                    >
                      <div>
                        <p className="text-sm font-bold text-zinc-800">{o.orderNumber}</p>
                        <p className="text-xs text-zinc-400">
                          {o.items.length} item(s) · {new Date(o.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge tone={o.status === "DELIVERED" ? "success" : o.status === "CANCELLED" ? "danger" : "info"}>
                          {o.status}
                        </Badge>
                        <span className="text-sm font-bold text-zinc-900">
                          {toNumber(o.total).toLocaleString()} Rs
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

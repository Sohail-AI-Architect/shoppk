import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/money";
import { CouponManager, type CouponRow } from "@/components/admin/coupon-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coupons" };

export default async function AdminCouponsPage() {
  await requireAdmin("/admin/coupons");

  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });

  const rows: CouponRow[] = coupons.map((c) => ({
    id: c.id,
    code: c.code,
    description: c.description,
    type: c.type,
    value: toNumber(c.value),
    minSubtotal: c.minSubtotal != null ? toNumber(c.minSubtotal) : null,
    maxDiscount: c.maxDiscount != null ? toNumber(c.maxDiscount) : null,
    usageLimit: c.usageLimit,
    usedCount: c.usedCount,
    perUserLimit: c.perUserLimit,
    startsAt: c.startsAt ? c.startsAt.toISOString() : null,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    isActive: c.isActive,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Coupons</h1>
        <p className="mt-1 text-sm text-zinc-500">Discount codes customers can apply at checkout.</p>
      </div>
      <CouponManager coupons={rows} />
    </div>
  );
}

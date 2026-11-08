import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { FREE_SHIPPING_MINIMUM, SHIPPING_FEE, toNumber } from "@/lib/money";
import type { Coupon } from "@prisma/client";

export type PricedTotals = {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
};

export function money(n: number) {
  return new Prisma.Decimal(Math.round(n * 100)).div(100);
}

/**
 * Server-side order pricing. Coupon is already validated by the caller
 * (active, window, limits, min subtotal). Never trust client-side amounts.
 */
export function computeTotals(subtotal: number, coupon: Coupon | null): PricedTotals {
  const round = (n: number) => Math.round(n * 100) / 100;

  let discount = 0;
  if (coupon) {
    if (coupon.type === "PERCENT") {
      discount = (subtotal * toNumber(coupon.value)) / 100;
      if (coupon.maxDiscount) discount = Math.min(discount, toNumber(coupon.maxDiscount));
    } else {
      discount = toNumber(coupon.value);
    }
    discount = Math.min(discount, subtotal); // never go below zero
  }

  const shipping = subtotal >= FREE_SHIPPING_MINIMUM ? 0 : SHIPPING_FEE;
  const total = round(subtotal - discount + shipping);

  return {
    subtotal: round(subtotal),
    discount: round(discount),
    shipping,
    total,
  };
}

/** Validates a coupon against cart subtotal. Returns the coupon or a rejection reason. */
export async function validateCoupon(
  code: string,
  subtotal: number,
  userId: string
): Promise<{ ok: true; coupon: Coupon } | { ok: false; reason: string }> {
  const coupon = await prisma.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) return { ok: false, reason: "Invalid coupon code" };

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now)
    return { ok: false, reason: "This coupon is not active yet" };
  if (coupon.expiresAt && coupon.expiresAt < now)
    return { ok: false, reason: "This coupon has expired" };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit)
    return { ok: false, reason: "This coupon has reached its usage limit" };

  const ordersWithCoupon = await prisma.order.count({
    where: { userId, couponCode: coupon.code, status: { not: "CANCELLED" } },
  });
  if (ordersWithCoupon >= coupon.perUserLimit)
    return { ok: false, reason: "You have already used this coupon" };

  if (coupon.minSubtotal && subtotal < toNumber(coupon.minSubtotal))
    return {
      ok: false,
      reason: `Minimum order amount for this coupon is Rs ${toNumber(coupon.minSubtotal)}`,
    };

  return { ok: true, coupon };
}

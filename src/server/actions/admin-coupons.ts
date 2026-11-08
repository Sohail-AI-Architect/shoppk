"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { couponInputSchema, fieldErrors } from "@/lib/validators";
import { money } from "@/server/pricing";

export type AdminCouponState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

function parseDate(value: string) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function createCoupon(input: unknown): Promise<AdminCouponState> {
  await requireAdmin("/admin/coupons");
  const parsed = couponInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid coupon", fieldErrors: fieldErrors(parsed.error) };
  const data = parsed.data;

  if (data.type === "PERCENT" && data.value > 90)
    return { error: "Percent discount above 90% is not allowed" };

  const existing = await prisma.coupon.findUnique({ where: { code: data.code } });
  if (existing) return { error: "This coupon code already exists" };

  const startsAt = parseDate(data.startsAt ?? "");
  if (startsAt === undefined) return { error: "Invalid start date" };
  const expiresAt = parseDate(data.expiresAt ?? "");
  if (expiresAt === undefined) return { error: "Invalid expiry date" };

  try {
    await prisma.coupon.create({
      data: {
        code: data.code,
        description: data.description || null,
        type: data.type,
        value: money(data.value),
        minSubtotal: data.minSubtotal ? money(data.minSubtotal) : null,
        maxDiscount: data.maxDiscount ? money(data.maxDiscount) : null,
        usageLimit: data.usageLimit ?? null,
        perUserLimit: data.perUserLimit,
        startsAt,
        expiresAt,
        isActive: data.isActive,
      },
    });
  } catch {
    return { error: "Could not create the coupon" };
  }
  revalidatePath("/admin/coupons");
  return { ok: true };
}

export async function updateCoupon(id: string, input: unknown): Promise<AdminCouponState> {
  await requireAdmin("/admin/coupons");
  const parsed = couponInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid coupon", fieldErrors: fieldErrors(parsed.error) };
  const data = parsed.data;

  if (data.type === "PERCENT" && data.value > 90)
    return { error: "Percent discount above 90% is not allowed" };

  const clash = await prisma.coupon.findUnique({ where: { code: data.code } });
  if (clash && clash.id !== id) return { error: "This coupon code already exists" };

  const startsAt = parseDate(data.startsAt ?? "");
  if (startsAt === undefined) return { error: "Invalid start date" };
  const expiresAt = parseDate(data.expiresAt ?? "");
  if (expiresAt === undefined) return { error: "Invalid expiry date" };

  try {
    await prisma.coupon.update({
      where: { id },
      data: {
        code: data.code,
        description: data.description || null,
        type: data.type,
        value: money(data.value),
        minSubtotal: data.minSubtotal ? money(data.minSubtotal) : null,
        maxDiscount: data.maxDiscount ? money(data.maxDiscount) : null,
        usageLimit: data.usageLimit ?? null,
        perUserLimit: data.perUserLimit,
        startsAt,
        expiresAt,
        isActive: data.isActive,
      },
    });
  } catch {
    return { error: "Could not update the coupon" };
  }
  revalidatePath("/admin/coupons");
  return { ok: true };
}

export async function deleteCoupon(id: string): Promise<AdminCouponState> {
  await requireAdmin("/admin/coupons");
  const used = await prisma.coupon.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });
  if (used && used._count.orders > 0) {
    await prisma.coupon.update({ where: { id }, data: { isActive: false } });
    revalidatePath("/admin/coupons");
    return { ok: true };
  }
  await prisma.coupon.delete({ where: { id } });
  revalidatePath("/admin/coupons");
  return { ok: true };
}

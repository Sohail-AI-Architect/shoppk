"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { checkoutSchema, validateCouponSchema } from "@/lib/validators";
import { placeOrder } from "@/server/orders";
import { computeTotals, validateCoupon } from "@/server/pricing";
import type { Prisma } from "@prisma/client";

export type CheckoutState = {
  error?: string;
  orderNumber?: string;
  redirectUrl?: string | null;
};

export async function applyCoupon(input: unknown): Promise<{ ok: boolean; reason?: string; discount?: number }> {
  const user = await requireUser();
  const parsed = validateCouponSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "Invalid coupon format" };

  // The client-subtotal is only used for the *preview* of the discount;
  // authoritative totals are recomputed inside placeOrder (never trusted).
  const subtotal = parsed.data.subtotal;
  if (subtotal <= 0) return { ok: false, reason: "Your cart is empty" };

  const result = await validateCoupon(parsed.data.code, subtotal, user.id);
  if (!result.ok) return { ok: false, reason: result.reason };

  const totals = computeTotals(subtotal, result.coupon);
  return { ok: true, discount: totals.discount };
}

export async function checkoutAction(input: unknown): Promise<CheckoutState> {
  const user = await requireUser();
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid checkout data" };
  }

  const result = await placeOrder(user.id, parsed.data);
  if (!result.ok) return { error: result.error };

  revalidatePath("/account/orders");
  revalidatePath("/admin/orders");

  return { orderNumber: result.orderNumber, redirectUrl: result.redirectUrl };
}

export async function getMyWishlistProductIds(): Promise<string[]> {
  const user = await requireUser();
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: user.id },
    include: { items: { select: { productId: true } } },
  });
  return wishlist?.items.map((i) => i.productId) ?? [];
}

export async function cancelMyOrder(orderId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payment: true } });
  if (!order || order.userId !== user.id) return { ok: false, error: "Order not found" };
  if (order.status !== "PENDING" && order.status !== "CONFIRMED")
    return { ok: false, error: "Order can no longer be cancelled" };

  // Restore the stock we reserved when the order was placed
  await prisma.$transaction(async (tx) => {
    const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
    for (const item of items) {
      if (item.productVariantId) {
        await tx.productVariant.update({
          where: { id: item.productVariantId },
          data: { stock: { increment: item.quantity } },
        });
      } else {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }
      await tx.product.update({
        where: { id: item.productId },
        data: { soldCount: { decrement: item.quantity } },
      });
      await tx.inventory.create({
        data: {
          productId: item.productId,
          productVariantId: item.productVariantId,
          delta: item.quantity,
          reason: "cancel-return",
          note: `Cancelled order ${order.orderNumber}`,
        },
      });
    }
    const timeline = (order.statusTimeline as unknown[]) ?? [];
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        statusTimeline: [
          ...timeline,
          { status: "CANCELLED", at: new Date().toISOString(), note: "Cancelled by customer" },
        ] as unknown as Prisma.InputJsonValue,
      },
    });
    await tx.payment.update({
      where: { orderId: order.id },
      // Only money actually collected gets REFUNDED — an unpaid (COD / pending
      // Stripe) order's payment record must not claim money was returned.
      data: {
        status:
          order.payment?.status === "PAID"
            ? "REFUNDED"
            : (order.payment?.status === "FAILED" ? "FAILED" : "CANCELLED"),
      },
    });
  });

  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${orderId}`);
  return { ok: true };
}

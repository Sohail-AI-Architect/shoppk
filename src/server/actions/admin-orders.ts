"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { orderStatusUpdateSchema, inventoryAdjustSchema, fieldErrors } from "@/lib/validators";
import type { Prisma } from "@prisma/client";

export type AdminOrderState = { ok?: boolean; error?: string };

export async function updateOrderStatus(input: unknown): Promise<AdminOrderState> {
  await requireAdmin("/admin/orders");
  const parsed = orderStatusUpdateSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid status update" };
  const { orderId, status, note } = parsed.data;

  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payment: true } });
  if (!order) return { error: "Order not found" };
  if (order.status === status && status !== "PENDING") return { error: "Order is already in this status" };
  // A cancelled order is final: re-opening it would corrupt stock/soldCount
  // (stock and soldCount deltas are only healed on the transition INTO
  // CANCELLED, so bouncing back out would double-count on the next cancel).
  if (order.status === "CANCELLED")
    return { error: "Cancelled orders are final and cannot be reopened" };

  const timeline = (order.statusTimeline as unknown[]) ?? [];
  const nowIso = new Date().toISOString();

  await prisma.$transaction(async (tx) => {
    // Returning stock when an order is cancelled after reserving it
    if (status === "CANCELLED" && order.status !== "CANCELLED") {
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
            note: `Order ${order.orderNumber} cancelled by admin`,
          },
        });
      }
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status,
        cancelledAt: status === "CANCELLED" ? new Date() : order.cancelledAt,
        deliveredAt: status === "DELIVERED" ? new Date() : order.deliveredAt,
        statusTimeline: [
          ...timeline,
          { status, at: nowIso, note: note || null, by: "admin" },
        ] as unknown as Prisma.InputJsonValue,
      },
    });

    if (status === "DELIVERED" && order.payment?.method === "COD") {
      await tx.payment.update({
        where: { orderId: order.id },
        data: { status: "PAID" },
      });
    } else if (status === "CANCELLED" && order.payment) {
      // Only money actually collected is refunded; an unpaid order's payment
      // record is simply cancelled (REFUNDED would imply money was returned).
      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status:
            order.payment.status === "PAID"
              ? "REFUNDED"
              : order.payment.status === "FAILED"
                ? "FAILED"
                : "CANCELLED",
        },
      });
    }
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/account/orders");
  return { ok: true };
}

export type InventoryState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

export async function adjustInventory(input: unknown): Promise<InventoryState> {  await requireAdmin("/admin/inventory");
  const parsed = inventoryAdjustSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid adjustment", fieldErrors: fieldErrors(parsed.error) };
  const { productId, productVariantId, setStock, note } = parsed.data;

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { variants: true },
  });
  if (!product) return { error: "Product not found" };

  await prisma.$transaction(async (tx) => {
    if (productVariantId) {
      const variant = product.variants.find((v) => v.id === productVariantId);
      if (!variant) throw new Error("Variant not found");
      const delta = setStock - variant.stock;
      await tx.productVariant.update({ where: { id: variant.id }, data: { stock: setStock } });
      if (delta !== 0) {
        await tx.inventory.create({
          data: {
            productId: product.id,
            productVariantId: variant.id,
            delta,
            reason: "adjustment",
            note: note || "Manual stock adjustment",
          },
        });
      }
    } else {
      const delta = setStock - product.stock;
      await tx.product.update({ where: { id: product.id }, data: { stock: setStock } });
      if (delta !== 0) {
        await tx.inventory.create({
          data: {
            productId: product.id,
            delta,
            reason: "adjustment",
            note: note || "Manual stock adjustment",
          },
        });
      }
    }
  });

  revalidatePath("/admin/inventory");
  return { ok: true };
}

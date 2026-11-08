import { Prisma, OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/money";
import { computeTotals, money, validateCoupon } from "@/server/pricing";
import { isValidCoords } from "@/lib/geo";
import type { checkoutSchema } from "@/lib/validators";
import type { z } from "zod";

type CheckoutInput = z.infer<typeof checkoutSchema>;

export type PlaceOrderResult =
  | { ok: true; orderNumber: string; redirectUrl: string | null }
  | { ok: false; error: string };

function generateOrderNumber() {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `SPK-${ym}-${rand}`;
}

export async function placeOrder(
  userId: string,
  input: CheckoutInput
): Promise<PlaceOrderResult> {
  // 1. Load the addressed data for the snapshot (address must belong to user)
  const address = await prisma.address.findFirst({
    where: { id: input.addressId, userId },
  });
  if (!address) return { ok: false, error: "Delivery address not found" };
  // Coordinates are required to be in range when present; legacy addresses
  // saved before the map picker existed are still allowed through.
  if (
    (address.latitude !== null || address.longitude !== null) &&
    !isValidCoords({ lat: address.latitude, lng: address.longitude })
  ) {
    return { ok: false, error: "The delivery address has invalid map coordinates" };
  }

  // 2. Load all requested products with their variants in one query
  const productIds = input.items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, status: "ACTIVE" },
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, variants: true },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  // 3. Validate every line item against the DB (price + stock). Never trust client.
  type Line = {
    productId: string;
    productVariantId: string | null;
    name: string;
    variantName: string | null;
    imageUrl: string | null;
    unitPrice: number;
    quantity: number;
  };
  const lines: Line[] = [];
  for (const item of input.items) {
    const product = productMap.get(item.productId);
    if (!product) return { ok: false, error: "One or more products are no longer available" };

    let variantName: string | null = null;
    let unitPrice = toNumber(product.price);
    let availableStock = product.stock;

    if (item.productVariantId) {
      const variant = product.variants.find(
        (v) => v.id === item.productVariantId && v.isActive
      );
      if (!variant) return { ok: false, error: "A selected variant is no longer available" };
      variantName = variant.name;
      unitPrice = variant.price ? toNumber(variant.price) : unitPrice;
      availableStock = variant.stock;
    }

    if (availableStock < item.quantity) {
      return {
        ok: false,
        error:
          availableStock === 0
            ? `"${product.name}" is out of stock`
            : `Only ${availableStock} left of "${product.name}"`,
      };
    }

    lines.push({
      productId: product.id,
      productVariantId: item.productVariantId ?? null,
      name: product.name,
      variantName,
      imageUrl: product.images[0]?.url ?? null,
      unitPrice,
      quantity: item.quantity,
    });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

  // 4. Validate the coupon server-side
  let coupon = null;
  if (input.couponCode) {
    const result = await validateCoupon(input.couponCode, subtotal, userId);
    if (!result.ok) return { ok: false, error: result.reason };
    coupon = result.coupon;
  }

  // 5. Compute the authoritative totals
  const totals = computeTotals(subtotal, coupon);

  const addressSnapshot = {
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    houseNumber: address.houseNumber,
    area: address.area,
    block: address.block,
    city: address.city,
    district: address.district,
    province: address.province,
    postalCode: address.postalCode,
    country: address.country,
    latitude: address.latitude,
    longitude: address.longitude,
  };

  // 6. Create the order (with a retry loop on the unique orderNumber)
  for (let attempt = 0; attempt < 3; attempt++) {
    const orderNumber = generateOrderNumber();
    try {
      const order = await prisma.$transaction(async (tx) => {
        // Consume coupon atomically (guards against concurrent checkouts)
        if (coupon) {
          const consumed = await tx.coupon.updateMany({
            where: {
              code: coupon.code,
              isActive: true,
              OR: [
                { usageLimit: null },
                { usageLimit: { gt: coupon.usedCount } },
              ],
            },
            data: { usedCount: { increment: 1 } },
          });
          if (consumed.count === 0)
            throw new Error("This coupon has reached its usage limit");
        }

        // Decrement stock atomically; fail the whole tx if stock raced away
        for (const line of lines) {
          if (line.productVariantId) {
            const updatedVariant = await tx.productVariant.updateMany({
              where: { id: line.productVariantId, stock: { gte: line.quantity } },
              data: { stock: { decrement: line.quantity } },
            });
            if (updatedVariant.count === 0)
              throw new Error(`Insufficient stock for "${line.name}"`);
          } else {
            const updatedProduct = await tx.product.updateMany({
              where: { id: line.productId, stock: { gte: line.quantity } },
              data: { stock: { decrement: line.quantity } },
            });
            if (updatedProduct.count === 0)
              throw new Error(`Insufficient stock for "${line.name}"`);
          }
          await tx.product.update({
            where: { id: line.productId },
            data: { soldCount: { increment: line.quantity } },
          });
          await tx.inventory.create({
            data: {
              productId: line.productId,
              productVariantId: line.productVariantId,
              delta: -line.quantity,
              reason: "order",
              note: `Order ${orderNumber}`,
            },
          });
        }

        return tx.order.create({
          data: {
            orderNumber,
            userId,
            status: OrderStatus.PENDING,
            subtotal: money(totals.subtotal),
            shipping: money(totals.shipping),
            discount: money(totals.discount),
            total: money(totals.total),
            couponCode: coupon?.code ?? null,
            shippingName: addressSnapshot.recipientName,
            shippingPhone: addressSnapshot.phone,
            addressSnapshot: addressSnapshot as unknown as Prisma.InputJsonValue,
            notes: input.notes || null,
            statusTimeline: [
              { status: "PENDING", at: new Date().toISOString(), note: "Order placed" },
            ] as unknown as Prisma.InputJsonValue,
            items: {
              create: lines.map((line) => ({
                productId: line.productId,
                productVariantId: line.productVariantId,
                name: line.name,
                variantName: line.variantName,
                imageUrl: line.imageUrl,
                unitPrice: money(line.unitPrice),
                quantity: line.quantity,
                lineTotal: money(line.unitPrice * line.quantity),
              })),
            },
            payment: {
              create: {
                method: input.paymentMethod,
                status: PaymentStatus.PENDING,
                amount: money(totals.total),
              },
            },
          },
          include: { payment: true },
        });
      });

      return await afterOrderCreated(order, input.paymentMethod);

      // Unique violation on orderNumber -> retry with a new number
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("usage limit") || msg.includes("stock"))
        return { ok: false, error: msg };
      if (attempt === 2) return { ok: false, error: "Could not place your order. Please try again." };
    }
  }
  return { ok: false, error: "Could not place your order. Please try again." };
}

async function afterOrderCreated(
  order: { id: string; orderNumber: string; total: Prisma.Decimal; shippingName: string },
  method: "COD" | "STRIPE"
): Promise<PlaceOrderResult> {
  if (method === "STRIPE") {
    const { getStripe, isStripeConfigured } = await import("@/lib/stripe");
    if (!isStripeConfigured()) {
      return { ok: false, error: "Online payment is not configured right now. Use Cash on Delivery." };
    }
    const stripe = getStripe();
    if (!stripe) return { ok: false, error: "Stripe is unavailable" };

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: undefined,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "pkr",
            unit_amount: toNumber(order.total) * 100,
            product_data: {
              name: `ShopPK order ${order.orderNumber}`,
              description: `${order.total} PKR for ${order.shippingName}`,
            },
          },
        },
      ],
      metadata: { orderId: order.id },
      success_url: `${appUrl}/payment/success?order=${order.orderNumber}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/payment/cancelled?order=${order.orderNumber}`,
    });

    if (!session.url) return { ok: false, error: "Stripe session could not be created" };

    await prisma.payment.update({
      where: { orderId: order.id },
      data: { reference: session.id },
    });

    return { ok: true, orderNumber: order.orderNumber, redirectUrl: session.url };
  }

  return { ok: true, orderNumber: order.orderNumber, redirectUrl: null };
}

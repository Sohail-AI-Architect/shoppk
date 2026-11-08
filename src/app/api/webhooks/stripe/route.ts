import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { Prisma, OrderStatus, PaymentStatus } from "@prisma/client";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ received: true, skipped: true });
  }
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "Stripe unavailable" }, { status: 503 });

  const secret = process.env.STRIPE_WEBHOOK_SECRET as string;
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const body = await request.text();
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.orderId;
    if (orderId && session.payment_status === "paid") {
      // Stock was reserved when the order was placed (inside placeOrder),
      // so the webhook only confirms the payment.
      await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { id: orderId } });
        if (!order || order.status === "CANCELLED") return;

        await tx.payment.update({
          where: { orderId: order.id },
          data: { status: PaymentStatus.PAID, reference: session.payment_intent as string },
        });

        await tx.order.update({
          where: { id: order.id },
          data: {
            status: OrderStatus.CONFIRMED,
            statusTimeline: [
              ...((order.statusTimeline as unknown[]) ?? []),
              { status: "CONFIRMED", at: new Date().toISOString(), note: "Payment received" },
            ] as unknown as Prisma.InputJsonValue,
          },
        });
      });
    }
  }

  return NextResponse.json({ received: true });
}

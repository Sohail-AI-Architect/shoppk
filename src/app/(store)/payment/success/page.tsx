import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PaymentSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; session_id?: string }>;
}) {
  const { order, session_id } = await searchParams;
  let orderNumber = order ?? "";

  if (session_id) {
    const payment = await prisma.payment.findFirst({
      where: { reference: session_id },
      include: { order: { select: { orderNumber: true } } },
    });
    if (payment) orderNumber = payment.order.orderNumber;
  }

  return (
    <div className="container-page flex flex-col items-center py-20 text-center">
      <CheckCircle2 className="h-20 w-20 text-emerald-500" />
      <h1 className="mt-4 text-2xl font-bold text-zinc-900">Payment successful!</h1>
      {orderNumber && (
        <p className="mt-2 text-sm text-zinc-500">
          Your order <span className="font-bold text-zinc-900">{orderNumber}</span> has been confirmed.
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <Link href="/account/orders" className={buttonVariants()}>View my orders</Link>
        <Link href="/products" className={buttonVariants({ variant: "outline" })}>Keep shopping</Link>
      </div>
    </div>
  );
}

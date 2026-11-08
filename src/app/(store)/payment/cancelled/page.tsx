import Link from "next/link";
import { XCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function PaymentCancelledPage() {
  return (
    <div className="container-page flex flex-col items-center py-20 text-center">
      <XCircle className="h-20 w-20 text-amber-500" />
      <h1 className="mt-4 text-2xl font-bold text-zinc-900">Payment cancelled</h1>
      <p className="mt-2 max-w-md text-sm text-zinc-500">
        Your order was kept as pending but the payment was not completed. You can try paying
        again from your order history, or pay cash on delivery by re-ordering.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/account/orders" className={buttonVariants()}>View my orders</Link>
        <Link href="/cart" className={buttonVariants({ variant: "outline" })}>Back to cart</Link>
      </div>
    </div>
  );
}

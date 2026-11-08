import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { isStripeConfigured } from "@/lib/stripe";
import CheckoutView from "./checkout-client";

export const dynamic = "force-dynamic";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  return (
    <CheckoutView
      addresses={addresses}
      stripeEnabled={isStripeConfigured()}
      userName={user.name}
      userPhone={user.phone ?? ""}
    />
  );
}

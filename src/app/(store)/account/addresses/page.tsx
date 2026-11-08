import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { AddressManager } from "@/components/store/address-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Addresses", robots: { index: false, follow: false } };

export default async function AccountAddressesPage() {
  const user = await requireUser("/account/addresses");
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });

  return (
    <div className="container-page py-6">
      <h1 className="mb-6 text-2xl font-bold text-zinc-900">My Addresses</h1>
      <AddressManager
        addresses={addresses.map((a) => ({
          id: a.id,
          label: a.label,
          recipientName: a.recipientName,
          phone: a.phone,
          line1: a.line1,
          line2: a.line2 ?? "",
          city: a.city,
          province: a.province,
          postalCode: a.postalCode ?? "",
          isDefault: a.isDefault,
        }))}
      />
    </div>
  );
}

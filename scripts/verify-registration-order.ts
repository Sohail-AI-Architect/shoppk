import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function assert(name: string, cond: boolean, detail = "") {
  const pass = Boolean(cond);
  console.log(`${pass ? "PASS" : "FAIL"} — DB: ${name}${detail ? " :: " + detail : ""}`);
  if (!pass) process.exitCode = 1;
}

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error("Usage: npx tsx --env-file=.env scripts/verify-registration-order.mts <email>");
    process.exit(2);
  }
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
  });
  assert("user exists", !!user, user?.id ?? "not found");
  assert("user.phone saved", !!user?.phone, user?.phone ?? "null");
  assert("user.phone normalized (03001234567)", user?.phone === "03001234567", user?.phone ?? "");

  if (!user) throw new Error("user not found");
  const address = await prisma.address.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  assert("first address belongs to user", !!address, address?.id ?? "none");
  assert("address.phone is the customer-edited one", address?.phone === "03334567890", address?.phone ?? "");
  assert("address.recipientName = profile name", address?.recipientName === user?.name, address?.recipientName ?? "");
  assert("address has coordinates", address?.latitude !== null && address?.longitude !== null,
    JSON.stringify({ lat: address?.latitude, lng: address?.longitude }));
  assert("address has auto-filled city", (address?.city ?? "").length > 1, address?.city ?? "");
  assert("address province", address?.province === "Sindh", address?.province ?? "");

  const order = await prisma.order.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });
  assert("order exists for user", !!order, order?.orderNumber ?? order?.id ?? "none");
  assert("order.shippingPhone = edited mobile", order?.shippingPhone === "03334567890", order?.shippingPhone ?? "");
  assert("order.shippingName = profile name", order?.shippingName === user?.name, order?.shippingName ?? "");
  const snap = (order?.addressSnapshot ?? {}) as Record<string, unknown>;
  assert(
    "order snapshot matches selected address",
    snap.phone === address?.phone && snap.recipientName === address?.recipientName &&
      Math.abs(Number(snap.latitude ?? 999) - (address?.latitude ?? -999)) < 1e-6,
    JSON.stringify({ snapPhone: snap.phone, snapLat: snap.latitude, snapName: snap.recipientName })
  );
  assert("order has items", (order?.items?.length ?? 0) > 0, `${order?.items?.length ?? 0} items`);
  assert("order line.userId secure association", order?.userId === user?.id, `${order?.userId} vs ${user?.id}`);
  console.log("\nUSER:", `${user?.name} <${user?.email}> phone=${user?.phone}`);
  console.log("ORDER:", order?.orderNumber, "total=" + order?.total + " shippingPhone=" + order?.shippingPhone);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

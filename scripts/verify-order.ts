import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({ where: { email: "e2e-tester10@shoppk-test.pk" } });
  if (!user) throw new Error("test user not found");
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 2,
    include: { payment: true },
  });
  console.log(JSON.stringify({ addresses, orders }, (key, value) =>
    typeof value === "bigint" ? Number(value) : value, 2));
  const checks: [string, boolean][] = [];
  const latest = addresses[0];
  checks.push(["saved address has valid lat/lng", !!latest && typeof latest.latitude === "number" && typeof latest.longitude === "number" && latest.latitude > 24 && latest.latitude < 25 && latest.longitude > 66 && latest.longitude < 68]);
  checks.push(["saved address has area", !!latest?.area]);
  checks.push(["saved address has city", !!latest?.city]);
  checks.push(["saved address belongs to correct user", addresses.every((a) => a.userId === user.id)]);
  const order = orders[0];
  const snap = (order?.addressSnapshot ?? {}) as Record<string, unknown>;
  checks.push(["order snapshot has coordinates", typeof snap.latitude === "number" && typeof snap.longitude === "number"]);
  checks.push(["order snapshot has recipient name", snap.recipientName === "Test Customer 10"]);
  checks.push(["order snapshot has phone", String(snap.phone ?? "").length >= 10]);
  checks.push(["order snapshot address matches selected address", snap.line1 === latest?.line1]);
  for (const [name, pass] of checks) console.log(`${pass ? "PASS" : "FAIL"} — DB: ${name}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());

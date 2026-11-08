import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, slug: true, price: true, stock: true },
    take: 5,
  });
  const users = await prisma.user.findMany({
    select: { email: true, name: true, role: true },
    take: 10,
  });
  const coupons = await prisma.coupon.findMany({
    select: { code: true, type: true, value: true, isActive: true, minSubtotal: true, expiresAt: true },
    take: 10,
  });
  console.log(JSON.stringify({ products, users, coupons }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

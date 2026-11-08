import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main() {
  const r = await prisma.$queryRaw`SELECT 1 AS ok`;
  console.log("raw ok:", JSON.stringify(r));
}
main().catch((e) => { console.error("FAIL:", e.message); process.exit(1); }).finally(() => prisma.$disconnect());

// Dump account/user rows for known emails (read-only diagnostic).
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const emails = ["admin@shoppk.pk", "customer@shoppk.pk", "e2e-tester10@shoppk-test.pk"];
async function main() {
for (const email of emails) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) { console.log(email, "NO USER"); continue; }
  const accounts = await prisma.account.findMany({ where: { userId: user.id } });
  console.log(JSON.stringify({
    email,
    user: { id: user.id, role: user.role, createdAt: user.createdAt },
    accounts: accounts.map((a) => ({
      id: a.id, providerId: a.providerId, accountId: a.accountId,
      passwordLen: a.password?.length, passwordPrefix: a.password?.slice(0, 12),
      createdAt: a.createdAt, updatedAt: a.updatedAt,
    })),
  }, null, 1));
}
}
main().finally(() => prisma.$disconnect());

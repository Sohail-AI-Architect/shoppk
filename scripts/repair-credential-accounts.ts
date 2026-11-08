// One-off migration: repair credential accounts whose accountId is the email
// (older seed convention) — Better Auth >=1.7 requires accountId === user.id.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const accounts = await prisma.account.findMany({
    where: { providerId: "credential" },
    include: { user: { select: { id: true, email: true } } },
  });
  let fixed = 0;
  for (const a of accounts) {
    if (a.accountId !== a.user.id) {
      await prisma.account.update({
        where: { id: a.id },
        data: { accountId: a.user.id },
      });
      fixed++;
      console.log(`fixed account for ${a.user.email}: accountId "${a.accountId}" -> user id`);
    }
  }
  console.log(`done — ${fixed} account(s) repaired`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

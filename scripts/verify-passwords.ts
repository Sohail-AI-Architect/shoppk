// Verify stored account passwords against expected credentials (read-only).
import { PrismaClient } from "@prisma/client";
import { verifyPassword } from "better-auth/crypto";

const prisma = new PrismaClient();

const EXPECTED = [
  { email: "admin@shoppk.pk", password: "Admin@1234" },
  { email: "admin@shoppk.pk", password: "admin1234" },
  { email: "admin@shoppk.pk", password: "Admin@123" },
  { email: "customer@shoppk.pk", password: "Customer@123" },
  { email: "sara@shoppk.pk", password: "Customer@123" },
];

async function main() {
  // proper approach: look up user by email then account
  for (const exp of EXPECTED) {
    const user = await prisma.user.findUnique({ where: { email: exp.email } });
    if (!user) {
      console.log(`NO USER ${exp.email}`);
      continue;
    }
    const accounts = await prisma.account.findMany({ where: { userId: user.id } });
    const withPw = accounts.find((a) => a.password);
    if (!withPw) {
      console.log(`${exp.email}: no password-bearing account`);
      continue;
    }
    const ok = await verifyPassword({ password: exp.password, hash: withPw.password ?? "" });
    console.log(`${exp.email} + "${exp.password}" -> ${ok ? "VALID" : "invalid"} (provider=${withPw.providerId})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

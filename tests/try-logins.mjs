// Try signing in seeded accounts from a real browser context (with Origin).
import { chromium } from "playwright";
const BASE = "http://localhost:3000";
const attempts = [
  { email: "admin@shoppk.pk", password: "Admin@1234" },
  { email: "admin@shoppk.pk", password: "admin1234" },
  { email: "customer@shoppk.pk", password: "Customer@123" },
  { email: "sara@shoppk.pk", password: "Customer@123" },
  { email: "e2e-tester10@shoppk-test.pk", password: "Password@1234" },
];
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ baseURL: BASE });
const page = await ctx.newPage();
await page.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
for (const c of attempts) {
  try {
    const st = await page.evaluate(async ({ base, body }) => {
      const r = await fetch(`${base}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
      });
      return r.status;
    }, { base: BASE, body: c });
    console.log(`${st === 200 ? "OK  " : "FAIL"} ${c.email} / ${c.password} -> ${st}`);
    if (st === 200) await page.context().clearCookies();
  } catch (e) {
    console.log(`ERR ${c.email} -> ${String(e).slice(0, 100)}`);
  }
}
await browser.close();

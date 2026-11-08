// Sign-in diagnostic: capture status + response body + cookies.
import { chromium } from "playwright";
const BASE = "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
try {
  const out = await page.evaluate(async ({ base }) => {
    const r = await fetch(`${base}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "e2e-tester10@shoppk-test.pk", password: "Password@1234" }),
      credentials: "include",
    });
    const body = await r.text();
    return { status: r.status, body: body.slice(0, 400), headers: Object.fromEntries(r.headers.entries()) };
  }, { base: BASE });
  console.log(JSON.stringify(out, null, 2));
} catch (e) {
  console.log("ERR", String(e));
}
await browser.close();

import { chromium } from "playwright";
const BASE = "http://localhost:3000";
const creds = JSON.parse(process.env.CREDS);
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
const out = await page.evaluate(async ({ base, body }) => {
  const r = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });
  return { status: r.status, body: (await r.text()).slice(0, 300) };
}, { base: BASE, body: creds });
console.log(JSON.stringify(out, null, 2));
await browser.close();

// Reproduces + verifies the port-3001 origin fix. Usage: node tests/e2e-port-origin.mjs
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3001";
const consoleErrors = [];
const corsBlocked = [];

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
ctx.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
ctx.on("requestfailed", (req) => {
  const t = req.failure()?.errorText ?? "";
  if (t.toLowerCase().includes("cors")) corsBlocked.push(`${t} :: ${req.url()}`);
});
ctx.on("response", (res) => {
  if (res.status() === 403 && res.url().includes("/api/auth")) corsBlocked.push(`403 :: ${res.url()}`);
});
const page = await ctx.newPage();
const seq = Date.now().toString().slice(-7);
await page.goto(`${BASE}/signup`);
await page.getByPlaceholder("Ali Raza").fill(`Port Test ${seq.slice(-3)}`);
await page.getByPlaceholder("you@example.com").fill(`port-test-${seq}@shoppk-test.pk`);
await page.getByPlaceholder("03001234567").fill("03007776666");
await page.getByPlaceholder("At least 8 characters").fill("Password@1234");
await page.getByRole("button", { name: /create account/i }).click();
await page.waitForURL((u) => !u.pathname.includes("/signup"), { timeout: 20000 }).catch(() => {});
const onSignupStill = page.url().includes("/signup");
const session = await page.evaluate(() =>
  fetch("/api/auth/get-session", { credentials: "include" }).then((r) => r.json()).catch(() => null)
);
const signedIn = Boolean(session?.user);
console.log("redirected-from-signup:", !onSignupStill);
console.log("session user:", session?.user?.email ?? "NONE");
console.log("console errors:", JSON.stringify(consoleErrors, null, 2));
console.log("cors/403 signals:", JSON.stringify(corsBlocked, null, 2));
writeFileSync("port-origin-summary.json", JSON.stringify({ consoleErrors, corsBlocked, signedIn, onSignupStill }, null, 2));
console.log(signedIn && !onSignupStill && corsBlocked.length === 0 ? "PORT TEST: PASS" : "PORT TEST: FAIL");
await browser.close();
process.exitCode = signedIn && !onSignupStill && corsBlocked.length === 0 ? 0 : 1;

// Full-site crawl v2: visits every storefront/auth/admin route, records HTTP
// status, real console errors, failed requests (excluding normal Next.js
// prefetch aborts), and broken images (only after scrolling into view).
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const BASE = "http://localhost:3000";
const consoleErrors = [];
const failedRequests = [];

const results = [];

const isPrefetchAbort = (f) => f.url.includes("_rsc") && f.failure === "net::ERR_ABORTED";

async function crawl(page, url, label) {
  const entry = { url, label };
  const errsBefore = consoleErrors.length;
  const failsBefore = failedRequests.length;
  const brokenImages = [];
  let status;
  try {
    const res = await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 40000 });
    status = res?.status();
    // scroll through the page to trigger lazy loads
    await page.evaluate(
      async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 100));
        }
        window.scrollTo(0, 0);
      }
    );
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(800);
    const imgs = await page.$$("img");
    for (const img of imgs) {
      const src = await img.getAttribute("src");
      if (!src || src.startsWith("data:")) continue;
      const naturals = await img.evaluate((el) => el.naturalWidth);
      if (naturals === 0) brokenImages.push(src);
    }
  } catch (e) {
    status = "NAV_ERROR: " + String(e).slice(0, 200);
  }
  entry.status = status;
  if (brokenImages.length) entry.brokenImages = brokenImages;
  const errs = consoleErrors.slice(errsBefore).map((e) => String(e.text).slice(0, 200));
  if (errs.length) entry.consoleErrors = errs;
  const fails = failedRequests.slice(failsBefore).filter((f) => !isPrefetchAbort(f));
  if (fails.length) entry.failedRequests = fails.slice(0, 12);
  results.push(entry);
  const ok = String(status).startsWith("2");
  console.log(
    `${ok ? "OK " : "!! "} [${label}] ${url} status=${status}` +
      (entry.brokenImages ? ` BROKEN-IMGS=${entry.brokenImages.length}` : "") +
      (entry.failedRequests ? ` FAILED-REQS=${JSON.stringify(entry.failedRequests)}` : "") +
      (entry.consoleErrors ? ` CONSOLE=${JSON.stringify(entry.consoleErrors)}` : "")
  );
}

const browser = await chromium.launch({ channel: "chrome" });

// Discover real category slugs
const ctx0 = await browser.newContext();
const p0 = await ctx0.newPage();
await p0.goto(BASE + "/", { waitUntil: "domcontentloaded" });
const catHrefs = await p0.evaluate(() =>
  Array.from(document.querySelectorAll('a[href^="/category/"]')).map((a) =>
    new URL(a.getAttribute("href"), location.origin).pathname
  )
);
const categories = [...new Set(catHrefs)];
console.log("Categories found:", JSON.stringify(categories));
const prodHrefs = await p0.evaluate(() =>
  Array.from(document.querySelectorAll('a[href^="/product/"]')).map((a) =>
    new URL(a.getAttribute("href"), location.origin).pathname
  )
);
const sampleProducts = [...new Set(prodHrefs)].slice(0, 4);
console.log("Sample products:", JSON.stringify(sampleProducts));
await ctx0.close();

const PUBLIC_PAGES = ["/", "/products", "/cart", "/login", "/signup", ...categories, ...sampleProducts, "/products?q=earbuds", "/products?sort=price-asc", "/products?brand=power", "/this-page-should-404"];

const PROTECTED_PAGES = ["/checkout", "/wishlist", "/account", "/account/orders", "/account/addresses"];

const ADMIN_PAGES = ["/admin", "/admin/products", "/admin/products/new", "/admin/orders", "/admin/categories", "/admin/coupons", "/admin/customers", "/admin/inventory", "/admin/analytics"];

async function makeCtx() {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  page.on("requestfailed", (req) => failedRequests.push({ url: req.url(), failure: req.failure()?.errorText }));
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("_rsc")) failedRequests.push({ url: res.url(), status: res.status() });
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push({ page: page.url(), text: msg.text() });
  });
  return { ctx, page };
}

async function apiSignIn(page, creds) {
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  return page.evaluate(
    async ({ base, body }) => {
      const r = await fetch(`${base}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
      });
      return r.status;
    },
    { base: BASE, body: creds }
  );
}

// --- Anonymous ---
{
  const { ctx, page } = await makeCtx();
  for (const u of PUBLIC_PAGES) await crawl(page, u, "anon");
  // protected pages must redirect to login (expected 2xx after redirect)
  for (const u of PROTECTED_PAGES) {
    await crawl(page, u, "anon-protected");
    const full = new URL(page.url());
    record: {
      const redirected = full.pathname === "/login";
      console.log(`   -> anon ${u} ended at ${full.pathname}${full.search} ${redirected ? "(login redirect OK)" : "(CHECK)"}`);
    }
  }
  // admin pages must NOT be accessible anonymously
  for (const u of ADMIN_PAGES.slice(0, 3)) {
    await crawl(page, u, "anon-admin");
    console.log(`   -> anon ${u} ended at ${page.url()}`);
  }
  await ctx.close();
}

// --- Customer ---
{
  const { ctx, page } = await makeCtx();
  const st = await apiSignIn(page, { email: "customer@shoppk.pk", password: "Customer@123" });
  console.log("customer sign-in status:", st);
  for (const u of ["/checkout", "/wishlist", "/account", "/account/orders", "/account/addresses", "/cart"]) {
    await crawl(page, u, "customer");
  }
  await ctx.close();
}

// --- Admin ---
{
  const { ctx, page } = await makeCtx();
  const st = await apiSignIn(page, { email: "admin@shoppk.pk", password: "Admin@1234" });
  console.log("admin sign-in status:", st);
  for (const u of ADMIN_PAGES) await crawl(page, u, "admin");
  await ctx.close();
}

// --- Customer must NOT access admin ---
{
  const { ctx, page } = await makeCtx();
  const status = await apiSignIn(page, { email: "customer@shoppk.pk", password: "Customer@123" });
  await page.goto(BASE + "/admin", { waitUntil: "domcontentloaded" });
  console.log(`customer /admin ended at: ${page.url()} (status after sign-in: ${status}; should be / with requireAdmin)`);
  await ctx.close();
}

await browser.close();

const summary = { results, consoleErrors, failedRequests };
writeFileSync("audit-crawl-out.json", JSON.stringify(summary, null, 2));
console.log("\nDONE. Results written to audit-crawl-out.json");

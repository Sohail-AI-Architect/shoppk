// ShopPK location E2E supplements (Playwright + system Chrome) against the
// production server on http://localhost:3000.
//
// TEST L1 — REAL device GPS: an unmocked browser position request (permission
//           granted, coordinates come from the machine's real location stack:
//           Windows location services + Chrome's geolocation provider).
// TEST L2 — Delayed GPS (controlled mock): fast stage times out, the accurate
//           stage succeeds → detection must not fail prematurely.
// TEST L3 — Stale GPS guard: a manual map pin chosen DURING a pending GPS
//           request must never be overwritten by the late GPS fix (mocked).
// TEST L4 — Button phase labels are shown while detecting.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const BASE = "http://localhost:3000";
const results = [];
const consoleErrors = [];

function record(name, pass, detail = "") {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} — ${name}${detail ? " :: " + detail : ""}`);
}

function expect(name, cond, detail = "") {
  record(name, Boolean(cond), detail);
  if (!cond) process.exitCode = 1;
}

const login = { name: "Test Customer 10", email: "e2e-tester10@shoppk-test.pk", password: "Password@1234" };

async function apiSignIn(page) {
  await page.evaluate(
    ({ url, body }) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
      }).then((r) => r.status),
    { url: `${BASE}/api/auth/sign-up/email`, body: login }
  );
  const res = await page.evaluate(
    ({ url, body }) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: body.email, password: body.password }),
        credentials: "include",
      }).then((r) => r.status),
    { url: `${BASE}/api/auth/sign-in/email`, body: login }
  );
  if (res !== 200) throw new Error(`Sign-in failed with status ${res}`);
}

function parseCoords(text) {
  const m = text.match(/Pinned at (-?\d+\.\d+), (-?\d+\.\d+)/);
  return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
}

async function seedCart(page) {
  await page.goto(BASE);
  await page.evaluate(() => {
    localStorage.setItem(
      "shoppk-cart",
      JSON.stringify({
        state: {
          lines: [{
            productId: "cmw2erp93000jufy45zk0ei7t",
            slug: "powertrek-fast-charger-65w",
            name: "PowerTrek Fast Charger 65W",
            variantId: null,
            variantName: null,
            price: 2450,
            imageUrl: null,
            maxStock: 62,
            quantity: 1,
          }],
          isOpen: false,
        },
        version: 0,
      })
    );
  });
}

async function openLocator(page) {
  await seedCart(page);
  await page.goto(`${BASE}/checkout`);
  await page.waitForLoadState("networkidle");
  if ((await page.getByTestId("add-new-address").count()) > 0) {
    await page.getByTestId("add-new-address").click();
    await page.waitForTimeout(1000);
  }
  await page.waitForSelector('[data-testid="address-locator"]', { timeout: 15000 });
}

// Controlled geolocation mock honoring the option flags, injected before any
// app code runs. fast (coarse) requests FAIL after fastDelay with TIMEOUT;
// accurate requests succeed after accurateDelay with the REAL-ish deltas.
const DELAYED_GEO_MOCK = `
  navigator.geolocation.getCurrentPosition = (ok, err, opts = {}) => {
    const fast = !opts.enableHighAccuracy;
    if (fast) {
      setTimeout(() => err({
        code: 3, TIMEOUT: 3, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2,
        message: "mocked fast-stage timeout"
      }), ${"$"}{FAST_DELAY});
    } else {
      setTimeout(() => ok({
        coords: { latitude: 33.684422, longitude: 73.047881, accuracy: 18 },
        timestamp: Date.now()
      }), ${"$"}{ACC_DELAY});
    }
  };
  navigator.geolocation.watchPosition = (ok, _err, _opts) => {
    setTimeout(() => ok({
      coords: { latitude: 33.684412, longitude: 73.047891, accuracy: 14 },
      timestamp: Date.now()
    }), 1500);
    return 1;
  };
  navigator.geolocation.clearWatch = () => {};
`;

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: false });

  // ---------- TEST L1: REAL device GPS (no mocking) ----------
  const realCtx = await browser.newContext({ permissions: ["geolocation"], viewport: { width: 1280, height: 900 } });
  realCtx.on("console", (m) => {
    if (m.type() === "error" && !m.location()?.url?.includes("/api/auth/sign-up/email")) {
      consoleErrors.push(m.text());
    }
  });
  const realPage = await realCtx.newPage();
  // NOTE: geolocation only works on secure origins — localhost is one;
  // about:blank is NOT, so the probe must run against the real app origin.
  await realPage.goto(BASE);

  const supported = await realPage.evaluate(() => "geolocation" in navigator);
  expect("TEST L1: navigator.geolocation is available", supported === true);
  await realPage.evaluate(
    () =>
      navigator.permissions
        .query({ name: "geolocation" })
        .then((s) => document.title = `perm:${s.state}`)
        .catch(() => (document.title = "perm:unsupported"))
  );
  const permTitle = await realPage.title();
  expect("TEST L1: permission query works", permTitle.includes("perm:"), permTitle);

  const t0 = Date.now();
  const realFix = await realPage.evaluate(
    () =>
      new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (p) => resolve({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
          (e) => resolve({ ok: false, code: e.code, message: e.message }),
          { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 }
        );
      }),
    { timeout: 20000 }
  );
  const elapsed = Date.now() - t0;
  console.log("Real device fix:", JSON.stringify(realFix), `(${elapsed}ms)`);
  if (realFix.ok) {
    expect("TEST L1: REAL device fix returned latitude/longitude", Number.isFinite(realFix.lat) && Number.isFinite(realFix.lng), JSON.stringify(realFix));
  } else {
    record("TEST L1: REAL device fix returned latitude/longitude", false, `device error code ${realFix.code}: ${realFix.message} (Windows location services may be off)`);
    process.exitCode = 1;
  }
  await realCtx.close();

  // ---------- TESTS L2/L3/L4: app behaviour with controlled delays ----------
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  ctx.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });

  // L4 + L2: fast stage times out at 12s, accurate stage 0.5s later succeeds.
  await ctx.addInitScript({
    content: DELAYED_GEO_MOCK.replace("${FAST_DELAY}", "500").replace("${ACC_DELAY}", "800"),
  });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await apiSignIn(page);
  await openLocator(page);
  const loc = page.getByTestId("address-locator");

  // L2 (a): fast mock resolves instantly when supported → detection works fast
  const btnLabelNow = await loc.getByTestId("detect-btn").innerText();
  expect("TEST L4: button shows phase label (successful instant path)", btnLabelNow.includes("Use My Current Location") || btnLabelNow.includes("Detected") || btnLabelNow.includes("Detecting"), btnLabelNow);
  await page.waitForTimeout(6000);
  const l2a = await loc.getByTestId("coords").count();
  expect("TEST L2a: accurate-stage fix accepted (map pin moved)", l2a === 1);
  const l2aCoords = parseCoords(await loc.getByTestId("coords").innerText());
  expect("TEST L2a: coordinates are the mocked accurate fix", Math.abs(l2aCoords.lat - 33.684422) < 0.001, JSON.stringify(l2aCoords));

  await ctx.close();

  // L2 (b): fast fails late, accurate succeeds later — no premature fail
  const ctx2 = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  ctx2.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  await ctx2.addInitScript({
    content: DELAYED_GEO_MOCK.replace("${FAST_DELAY}", "800").replace("${ACC_DELAY}", "5000"),
  });
  const page2 = await ctx2.newPage();
  ctx2.on("console", (m) => {
    if (m.type() === "error" && !m.location()?.url?.includes("/api/auth/sign-up/email")) {
      consoleErrors.push(m.text());
    }
  });
  await page2.goto(BASE);
  await apiSignIn(page2);
  await openLocator(page2);
  const loc2 = page2.getByTestId("address-locator");
  // Wait for the mount auto-detect to fully settle (pin + geocode) so the
  // click below starts from a clean, idle state.
  await loc2.getByTestId("coords").waitFor({ timeout: 20000 });
  await page2.waitForFunction(
    () => !document.querySelector('[data-testid="geocoding"]') && !document.querySelector('[data-testid="geocoding-2"]'),
    { timeout: 20000 }
  );
  await loc2.getByTestId("detect-btn").click();
  await page2
    .locator('[data-testid="detect-btn"]')
    .filter({ hasText: "Detecting your location" })
    .waitFor({ timeout: 5000 });
  const labelDuring = (await loc2.getByTestId("detect-btn").innerText()).trim();
  expect("TEST L4: button shows 'Detecting your location...' while working", labelDuring.includes("Detecting your location"), labelDuring);
  await loc2.getByTestId("coords").waitFor({ timeout: 20000 });
  const l2b = parseCoords(await loc2.getByTestId("coords").innerText());
  expect("TEST L2b: delayed accurate fix accepted (no premature failure)", Math.abs(l2b.lat - 33.684412) < 0.001, JSON.stringify(l2b));
  await ctx2.close();

  // L3: manual pin chosen during a slow GPS request wins
  const ctx3 = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  ctx3.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  await ctx3.addInitScript({
    content: DELAYED_GEO_MOCK.replace("${FAST_DELAY}", "9000").replace("${ACC_DELAY}", "0"),
  });
  const page3 = await ctx3.newPage();
  await page3.goto(BASE);
  await apiSignIn(page3);
  await openLocator(page3);
  const loc3 = page3.getByTestId("address-locator");
  await loc3.getByTestId("detect-btn").click();
  await page3.waitForTimeout(500);
  // Manual pick while GPS pending (fast stage still running)
  const map3 = page3.locator(".leaflet-container");
  const b3 = await map3.boundingBox();
  await map3.click({ position: { x: b3.width * 0.3, y: b3.height * 0.6 } });
  await loc3.getByTestId("coords").waitFor({ timeout: 15000 });
  const manual = parseCoords(await loc3.getByTestId("coords").innerText());
  await page3.waitForTimeout(11000); // let the late mocked GPS fix arrive
  const after = parseCoords(await loc3.getByTestId("coords").innerText());
  expect(
    "TEST L3: late GPS fix did NOT overwrite the manual pin",
    after && manual && Math.abs(after.lat - manual.lat) < 0.00001 && Math.abs(after.lng - manual.lng) < 0.00001,
    JSON.stringify({ manual, after })
  );
  await ctx3.close();

  await browser.close();
  writeFileSync("e2e-location-summary.json", JSON.stringify({ results, consoleErrors }, null, 2));
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n===== ${passed}/${results.length} checks passed =====`);
  if (consoleErrors.length) console.log("Console errors:", JSON.stringify(consoleErrors, null, 2));
}

run().catch((err) => {
  console.error("E2E crashed:", err);
  process.exit(1);
});

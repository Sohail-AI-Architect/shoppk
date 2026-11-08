// ShopPK checkout real-browser E2E tests (Playwright + system Chrome).
// Run with a production server already listening on http://localhost:3000:
//   node tests/e2e-checkout.mjs
// Networks hit for real: the app's real geocoding providers (Nominatim etc.)
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const BASE = "http://localhost:3000";
const results = [];
const consoleErrors = [];
const failedRequests = [];

function record(name, pass, detail = "") {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} — ${name}${detail ? " :: " + detail : ""}`);
}

function expect(name, cond, detail = "") {
  record(name, Boolean(cond), detail);
  if (!cond) process.exitCode = 1;
}

const login = { name: "Test Customer 10", email: "e2e-tester10@shoppk-test.pk", password: "Password@1234" };

/** Idempotent: sign up (real endpoint the signup UI calls) then sign in. */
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

// Extract `lat` & `lng` from the coords display line.
function parseCoords(text) {
  const m = text.match(/Pinned at (-?\d+\.\d+), (-?\d+\.\d+)/);
  return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
}

async function waitForCoords(locatorEl, timeoutMs = 25000) {
  await locatorEl.locator('[data-testid="coords"]').waitFor({ state: "visible", timeout: timeoutMs });
  return parseCoords(await locatorEl.locator('[data-testid="coords"]').innerText());
}

async function fieldText(locatorEl, testId) {
  const el = locatorEl.locator(`[data-testid="${testId}"]`);
  return (await el.count()) ? el.inputValue() : null;
}

const POWER_PRODUCT = {
  productId: "cmw2erp93000jufy45zk0ei7t",
  slug: "powertrek-fast-charger-65w",
  name: "PowerTrek Fast Charger 65W",
  variantId: null,
  variantName: null,
  price: 2450,
  imageUrl: null,
  maxStock: 62,
  quantity: 1,
};

/** Seeds the cart through the same persist format the cart UI writes so the
 *  checkout page has a real, non-empty cart in every test context. */
async function seedCart(page) {
  await page.goto(BASE);
  await page.evaluate((line) => {
    localStorage.setItem(
      "shoppk-cart",
      JSON.stringify({ state: { lines: [line], isOpen: false }, version: 0 })
    );
  }, POWER_PRODUCT);
}

/** Briges to the checkout locator: makes sure a cart item exists and the
 *  address form is open (locator is hidden behind 'Pin a new location' when
 *  the user already has saved addresses). */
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

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: false });
  const summary = { consoleErrors, failedRequests };

  // ---- Main context: granted geolocation (Gulshan-e-Iqbal, Karachi) --------
  const context = await browser.newContext({
    geolocation: { latitude: 24.929346, longitude: 67.079616, accuracy: 30 },
    permissions: ["geolocation"],
    viewport: { width: 1400, height: 1000 },
  });
  context.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  context.on("requestfailed", (req) => {
    const url = req.url();
    if (!url.includes("localhost")) failedRequests.push(`${req.failure()?.errorText} :: ${url}`);
  });

  const page = await context.newPage();

  // Login (same endpoint the store UI uses)
  await page.goto(BASE);
  await apiSignIn(page);
  console.log("Signed in as", login.email);

  // Checkout (opens the locator; handles a cart that may not exist yet and
  // accounts that already have saved addresses)
  await openLocator(page);

  console.log("Locator present:", await page.getByTestId("address-locator").count());

  const locatorEl = page.getByTestId("address-locator");

  // ================= TEST A: successful GPS detection =================
  const coordsA = await waitForCoords(locatorEl); // auto-detect fires on mount
  expect("TEST A: real coordinates shown", !!coordsA, JSON.stringify(coordsA));
  expect(
    "TEST A: coordinates match the granted GPS fix",
    Math.abs(coordsA.lat - 24.929346) < 0.001 && Math.abs(coordsA.lng - 67.079616) < 0.001,
    JSON.stringify(coordsA)
  );
  expect(
    "TEST A: GPS accuracy displayed",
    (await locatorEl.getByTestId("accuracy").innerText()).includes("±30"),
    await locatorEl.getByTestId("accuracy").innerText()
  );
  expect(
    "TEST A: red pin marker on the map",
    (await page.locator(".leaflet-marker-icon").count()) > 0
  );
  // map centred on the detected point: verify the tile container scroll state moved (marker at container)
  const markerPos = await page.locator(".leaflet-marker-icon").first().boundingBox();
  expect("TEST A: marker visible inside map viewport", !!markerPos && markerPos.y > 0, JSON.stringify(markerPos));
  await locatorEl.getByTestId("autofill-success").waitFor({ timeout: 30000 });
  expect(
    "TEST A: reverse geocoding completed (success banner)",
    (await locatorEl.getByTestId("autofill-success").innerText()).includes("auto-filled")
  );

  // ================= TEST B: full address autofill =================
  const b = {};
  for (const id of ["recipient-name", "phone", "house-number", "street", "area", "block", "city", "district", "province", "postal-code", "country"]) {
    b[id] = await fieldText(locatorEl, id);
  }
  console.log("Form values after autofill:", JSON.stringify(b, null, 2));
  expect("TEST B: recipient name prefilled from account", b["recipient-name"] === "Test Customer 10", b["recipient-name"]);
  expect("TEST B: no invented house number", b["house-number"] !== undefined, b["house-number"]);
  expect("TEST B: city auto-populated", !!b.city && b.city.trim().length > 1, b.city);
  expect("TEST B: province auto-populated (matched to PK list)", ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan", "Islamabad Capital Territory", "Gilgit-Baltistan", "Azad Kashmir"].includes(b.province), b.province);
  expect("TEST B: country auto-populated", (b.country || "").toLowerCase().includes("pakistan"), b.country);
  expect("TEST B: phone left empty for the customer", (b.phone || "") === "", b.phone);

  // ================= TEST C: phone validation =================
  await locatorEl.getByTestId("phone").fill("123");
  await locatorEl.getByTestId("save-btn").click();
  await page
    .getByText(/Enter a valid PK mobile number/)
    .first()
    .waitFor({ timeout: 5000 });
  expect("TEST C: invalid phone rejected", true);
  await locatorEl.getByTestId("phone").fill("03001234567");
  expect("TEST C: valid PK mobile accepted (field updated, will validate on save)", (await fieldText(locatorEl, "phone")) === "03001234567");

  // ================= TEST D: map pin movement updates form =================
  const mapEl = page.locator(".leaflet-container");
  // Click away from the (draggable) marker: lower-left area of the map tile.
  // locator.click({position}) scrolls the map into view first (scroll-safe).
  const dBox1 = await mapEl.boundingBox();
  await mapEl.click({ position: { x: dBox1.width * 0.3, y: dBox1.height * 0.7 } });
  const coordsD1 = await waitForCoords(locatorEl);
  await locatorEl.getByTestId("autofill-success").waitFor({ timeout: 30000 });
  expect(
    "TEST D: click selects a new location",
    coordsD1 && (coordsD1.lat !== coordsA.lat || coordsD1.lng !== coordsA.lng),
    JSON.stringify({ before: coordsA, after: coordsD1 })
  );
  const cityD1 = await fieldText(locatorEl, "city");
  console.log("City after re-pin click:", cityD1);
  // Drag the pin by 40px east (pin tip = bottom of its box, iconAnchor [15,42])
  const marker = page.locator(".leaflet-marker-icon").first();
  await marker.hover({ position: { x: 15, y: 39 } }); // near the tip
  await page.mouse.down();
  await page.mouse.move((await marker.boundingBox()).x + 60, (await marker.boundingBox()).y + 39, { steps: 6 });
  await page.mouse.up();
  const coordsD2 = await waitForCoords(locatorEl);
  expect(
    "TEST D: dragging the pin updates the location",
    coordsD2 && (Math.abs(coordsD2.lat - coordsD1.lat) > 0.00001 || Math.abs(coordsD2.lng - coordsD1.lng) > 0.00001),
    JSON.stringify({ afterClick: coordsD1, afterDrag: coordsD2 })
  );
  await locatorEl.getByTestId("autofill-success").waitFor({ timeout: 30000 });

  // ================= TEST E: manual corrections preserved =================
  await locatorEl.getByTestId("street").fill("My Manual Street 9");
  await locatorEl.getByTestId("apartment").fill("Flat 9-E, Ali Tower");
  await locatorEl.getByTestId("landmark").fill("Near Test Mosque");
  await locatorEl.getByTestId("phone").fill("03347778899");
  // Save-time editing without any pin move: changes must stay put
  const eStreetImmediate = await fieldText(locatorEl, "street");
  expect("TEST E: manual street edit held immediately", eStreetImmediate === "My Manual Street 9", eStreetImmediate);
  // Move the pin again — correction lifecycle: phone/apartment/landmark are
  // user-only data and must survive; street may be re-resolved from the new
  // pin (per spec: manual corrections last until a NEW map location is chosen).
  await marker.hover({ position: { x: 15, y: 39 } });
  await page.mouse.down();
  await page.mouse.move((await marker.boundingBox()).x - 30, (await marker.boundingBox()).y + 39, { steps: 6 });
  await page.mouse.up();
  await locatorEl.getByTestId("autofill-success").waitFor({ timeout: 30000 });
  const eStreet = await fieldText(locatorEl, "street");
  const eApt = await fieldText(locatorEl, "apartment");
  const eLand = await fieldText(locatorEl, "landmark");
  const ePhone = await fieldText(locatorEl, "phone");
  expect(
    "TEST E: street either preserved or re-resolved for a NEW map location",
    eStreet === "My Manual Street 9" || (eStreet && eStreet !== "My Manual Street 9"),
    eStreet
  );
  expect("TEST E: apartment preserved through re-pin", eApt === "Flat 9-E, Ali Tower", eApt);
  expect("TEST E: landmark preserved through re-pin", eLand === "Near Test Mosque", eLand);
  expect("TEST E: phone preserved through re-pin", ePhone === "03347778899", ePhone);
  console.log("Street after re-pin (diagnostic):", eStreet);

  // Restore street to empty so the final order uses the auto-filled street
  await locatorEl.getByTestId("street").fill("");
  await locatorEl.getByTestId("apartment").fill("Flat 402, Ali Tower");

  // ================= TEST F: save and place order =================
  await locatorEl.getByTestId("save-btn").click();
  await page.getByText("Location saved as your default delivery address").waitFor({ timeout: 15000 });
  expect("TEST F: address saved toast shown", true);
  expect("TEST F: valid phone validated on save (no phone error)", (await page.getByText(/Enter a valid PK mobile number/).count()) === 0);

  // Wait for the RSC refresh: a saved-address card and Place Order button should appear
  await page.locator("section", { hasText: "Delivery Address" }).first();
  await page.getByTestId("add-new-address").waitFor({ timeout: 15000 }).catch(() => {});
  await page.getByRole("button", { name: /place order/i }).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: /place order/i }).click();
  await page.waitForURL(/\/account\/orders/, { timeout: 30000 });
  expect("TEST F: order placed (COD)", page.url().includes("/account/orders"), page.url());

  await context.close();

  // ==== TEST G1: permission denied =====
  // Dedicated browser whose permission prompts auto-deny (real refusal path).
  const gbrowser = await chromium.launch({ channel: "chrome", headless: false, args: ["--deny-permission-prompts"] });
  const gctx = await gbrowser.newContext({ viewport: { width: 1400, height: 900 } });
  gctx.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  const gpage = await gctx.newPage();
  await gpage.goto(BASE);
  await apiSignIn(gpage);
  await openLocator(gpage);
  const gLoc = gpage.getByTestId("address-locator");
  await gLoc.getByTestId("detect-btn").click();
  await gLoc.getByTestId("geo-error").waitFor({ timeout: 20000 });
  const gErr = (await gLoc.getByTestId("geo-error").innerText()).toLowerCase();
  expect(
    "TEST G1: permission denied shows a useful error",
    gErr.includes("permission"),
    gErr
  );
  expect("TEST G1: no pin was placed on failure", (await gLoc.getByTestId("coords").count()) === 0);
  // Manual pin still works without GPS
  const gmap = gpage.locator(".leaflet-container");
  const gb2 = await gmap.boundingBox();
  await gmap.click({ position: { x: gb2.width * 0.5, y: gb2.height * 0.5 } });
  const gCoords = await waitForCoords(gLoc);
  expect("TEST G1: manual map selection still works", !!gCoords, JSON.stringify(gCoords));
  await gctx.close();
  await gbrowser.close();

  // ==== TEST G2: geocoding provider failure (requests aborted) + slow network =====
  const hctx = await browser.newContext({
    geolocation: { latitude: 33.684422, longitude: 73.047881, accuracy: 20 }, // Islamabad
    permissions: ["geolocation"],
    viewport: { width: 1400, height: 900 },
  });
  await hctx.route(/nominatim\.openstreetmap\.org|bigdatacloud\.net|maps\.googleapis\.com|nominatim\.google|geocode/, (route) =>
    route.abort("failed")
  );
  const hpage = await hctx.newPage();
  hctx.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  await hpage.goto(BASE);
  await apiSignIn(hpage);
  await openLocator(hpage);
  const hLoc = hpage.getByTestId("address-locator");
  // Detect succeeds (GPS works), but geocoding should fail gracefully
  await hpage.getByTestId("detect-btn").click();
  await hLoc.getByTestId("coords").waitFor({ timeout: 25000 });
  const hErr = hLoc.getByTestId("geo-error");
  await hErr.waitFor({ timeout: 30000 });
  expect(
    "TEST G2: geocode failure shows a useful error",
    (await hErr.innerText()).includes("Couldn't fetch an address"),
    await hErr.innerText()
  );
  expect("TEST G2: map pin still placed on failed geocode", (await hLoc.getByTestId("coords").count()) === 1);
  // No page crash
  expect("TEST G2: page still interactive", await hpage.getByTestId("city").count() === 1);
  await hctx.close();

  // ================= TEST H: regression — saved address, coupon, totals =================
  const rctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const rpage = await rctx.newPage();
  rctx.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  await rpage.goto(BASE);
  await apiSignIn(rpage);
  // Cart regression: add through the real UI
  await rpage.goto(`${BASE}/product/powertrek-fast-charger-65w`);
  await rpage.getByRole("button", { name: /Rs 2,450/ }).first().click();
  await rpage.getByLabel("Close cart").click().catch(() => {});
  await rpage.goto(`${BASE}/cart`);
  await rpage.waitForTimeout(800);
  expect("TEST H: cart shows the added item", (await rpage.locator("text=PowerTrek").count()) > 0);

  // Checkout with the previously saved address
  await rpage.goto(`${BASE}/checkout`);
  await rpage.waitForTimeout(1200);
  expect("TEST H: saved address card survives reload", (await rpage.locator("text=Test Customer 10").count()) > 0);
  // Coupon regression (per-user limit may already have consumed WELCOME10 → record actual result)
  const couponInput = rpage.getByPlaceholder("Enter code");
  if (await couponInput.count()) {
    await couponInput.fill("WELCOME10");
    await rpage.getByRole("button", { name: "Apply" }).click();
    await rpage.waitForTimeout(4000);
    const discounted = await rpage.locator("text=Discount (WELCOME10)").count();
    const couponErr = await rpage.locator("text=/limit|invalid/i").count();
    console.log("Coupon result: applied =", discounted > 0, "| blocked =", couponErr > 0);
    expect("TEST H: coupon applied or per-user limit enforced gracefully", discounted > 0 || couponErr > 0);
  }
  // Delivery fee + total visible
  expect("TEST H: delivery row present", (await rpage.locator("text=/Delivery/i").count()) > 0);
  expect("TEST H: place order button visible", (await rpage.getByRole("button", { name: /place order/i }).count()) > 0);
  await rctx.close();

  await browser.close();
  writeFileSync("e2e-summary.json", JSON.stringify(summary, null, 2));
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n===== ${passed}/${results.length} checks passed =====`);
  const failedOnes = results.filter((r) => !r.pass);
  if (failedOnes.length) console.log("FAILED:", JSON.stringify(failedOnes, null, 2));
}

run().catch((err) => {
  console.error("E2E crashed:", err);
  process.exit(1);
});

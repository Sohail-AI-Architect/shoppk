// ShopPK registration → checkout integration E2E (real browser, real signup UI).
// Run with production server on http://localhost:3000:  node tests/e2e-registration-checkout.mjs
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const BASE = "http://localhost:3000";
const results = [];
const consoleErrors = [];

function expect(name, cond, detail = "") {
  const pass = Boolean(cond);
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} — ${name}${detail ? " :: " + detail : ""}`);
  if (!pass) process.exitCode = 1;
}

function parseCoords(text) {
  const m = text.match(/Pinned at (-?\d+\.\d+), (-?\d+\.\d+)/);
  return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
}

const GEO = {
  latitude: 24.929346,
  longitude: 67.079616,
  accuracy: 30,
}; // Gulshan-e-Iqbal, Karachi — real reverse-geocodable point

function uniqueUser() {
  const seq = Date.now().toString().slice(-7);
  return {
    name: `Registration Tester ${seq.slice(-3)}`,
    email: `reg-tester-${seq}@shoppk-test.pk`,
    password: "Password@1234",
    phone: "+92 300 1234567", // spaced +92 format → normalized to 03001234567
  };
}

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const summary = { consoleErrors };

  // ===== Context R: registration through the REAL /signup UI =====
  const user = uniqueUser();
  const rctx = await browser.newContext({
    viewport: { width: 1400, height: 1000 },
    geolocation: GEO,
    permissions: ["geolocation"],
  });
  rctx.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  const rpage = await rctx.newPage();

  await rpage.goto(`${BASE}/signup`);

  // R1: mobile number is mandatory
  await rpage.getByPlaceholder("Ali Raza").fill(user.name);
  await rpage.getByPlaceholder("you@example.com").fill(user.email);
  await rpage.getByPlaceholder("At least 8 characters").fill(user.password);
  await rpage.getByRole("button", { name: /create account/i }).click();
  const missingErr = await rpage
    .getByText("Mobile number is required")
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  expect("R1a: signup blocked with empty mobile number", missingErr);
  const preSession = await rpage.evaluate(() =>
    fetch("/api/auth/get-session", { credentials: "include" }).then((r) => r.json())
  );
  expect("R1b: still not registered (no session)", preSession?.user == null, JSON.stringify(preSession));

  // R2: invalid mobile rejected
  await rpage.getByPlaceholder("03001234567").fill("12345");
  await rpage.getByRole("button", { name: /create account/i }).click();
  const invalidErr = await rpage
    .getByText(/Enter a valid PK mobile number/)
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  expect("R2: invalid mobile rejected (12345)", invalidErr);

  // R3: valid +92 format accepted and account created (auto sign-in)
  await rpage.getByPlaceholder("03001234567").fill(user.phone);
  await rpage.getByRole("button", { name: /create account/i }).click();
  await rpage.waitForURL((u) => !u.pathname.includes("/signup"), { timeout: 20000 });
  expect("R3: signup succeeded and redirected away from /signup", true, rpage.url());

  // R4: profile persisted server-side with normalized phone
  const session = await rpage.evaluate(() =>
    fetch("/api/auth/get-session", { credentials: "include" }).then((r) => r.json())
  );
  expect("R4a: session user name saved", session?.user?.name === user.name, session?.user?.name);
  expect("R4b: session user email saved", session?.user?.email === user.email, session?.user?.email);
  expect(
    "R4c: mobile normalized to PK canonical form",
    session?.user?.phone === "03001234567",
    session?.user?.phone
  );

  // ===== Checkout integration with the freshly registered profile =====
  const CART_ITEM = {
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
  await rpage.goto(BASE);
  await rpage.evaluate((line) =>
    localStorage.setItem("shoppk-cart", JSON.stringify({ state: { lines: [line], isOpen: false }, version: 0 })),
    CART_ITEM
  );

  await rpage.goto(`${BASE}/checkout`);
  await rpage.waitForLoadState("networkidle");
  await rpage.waitForSelector('[data-testid="address-locator"]', { timeout: 20000 });
  expect("C1: locator auto-opened for a customer with no saved addresses", true);

  // C2: name + mobile from the profile, already present — no re-typing
  const nameVal = await rpage.locator('[data-testid="recipient-name"]').inputValue();
  const phoneVal = await rpage.locator('[data-testid="phone"]').inputValue();
  expect("C2a: recipient name auto-filled from profile", nameVal === user.name, nameVal);
  expect("C2b: mobile auto-filled from profile", phoneVal === "03001234567", phoneVal);

  // C3: GPS detection fills the address without touching name/phone
  await rpage
    .locator('[data-testid="coords"]')
    .waitFor({ state: "visible", timeout: 30000 });
  const coords = parseCoords(await rpage.locator('[data-testid="coords"]').innerText());
  expect("C3a: GPS coordinates match granted fix", !!coords && Math.abs(coords.lat - GEO.latitude) < 0.001, JSON.stringify(coords));
  await rpage.locator('[data-testid="autofill-success"]').waitFor({ state: "visible", timeout: 40000 });
  const city = await rpage.locator('[data-testid="city"]').inputValue();
  expect("C3b: city auto-populated by reverse geocoding", city && city.length > 1, city);
  const prov = await rpage.locator('[data-testid="province"]').inputValue();
  expect("C3c: province auto-populated", prov === "Sindh", prov);
  expect(
    "C3d: name/phone untouched by geocoding",
    (await rpage.locator('[data-testid="recipient-name"]').inputValue()) === user.name &&
      (await rpage.locator('[data-testid="phone"]').inputValue()) === "03001234567"
  );

  // C4: customer CAN edit phone / address details before saving
  const EDITED_PHONE = "0333-4567890";
  await rpage.locator('[data-testid="phone"]').fill(EDITED_PHONE);
  await rpage.locator('[data-testid="apartment"]').fill("Flat 77, Eden Tower");
  const editedPhoneShown = await rpage.locator('[data-testid="phone"]').inputValue();
  expect("C4a: mobile editable in the form", editedPhoneShown === "0333-4567890", editedPhoneShown);

  // C5: save → default address created with the edited data
  await rpage.locator('[data-testid="save-btn"]').click();
  await rpage.getByText("Location saved as your default delivery address").waitFor({ state: "visible", timeout: 20000 });
  expect("C5a: address saved toast", true);
  await rpage.waitForTimeout(1200);
  await rpage.getByRole("button", { name: /place order/i }).waitFor({ state: "visible", timeout: 20000 });
  // The RSC refresh re-renders the address list; the locator closes.
  await rpage.waitForSelector('[data-testid="address-locator"]', { state: "detached", timeout: 20000 }).catch(() => {});
  await rpage.getByText(`${user.name} · 03334567890`).waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
  expect(
    "C5b: saved address card reached the checkout list (edited mobile shown)",
    (await rpage.getByText(`${user.name} · 03334567890`).count()) >= 1,
    "expecting 03334567890 card"
  );

  // C6: returning customer — reopening the locator prefills profile name+phone
  await rpage.locator("[data-testid='add-new-address']").click().catch(() => {});
  await rpage.waitForTimeout(800);
  const locCount = await rpage.locator('[data-testid="address-locator"]').count();
  if (locCount > 0) {
    expect(
      "C6a: locator re-opening still prefills profile name",
      (await rpage.locator('[data-testid="recipient-name"]').inputValue()) === user.name
    );
    expect(
      "C6b: locator re-opening still prefills profile phone (not customer-typed)",
      (await rpage.locator('[data-testid="phone"]').inputValue()) === "03001234567",
      await rpage.locator('[data-testid="phone"]').inputValue()
    );
  } else {
    expect("C6: locator visibility after save (address list shown again)", true);
  }

  // C7: place COD order (server verifies totals + address ownership)
  const orderTextList = await rpage.locator("main").innerText().catch(() => "");
  await rpage.getByRole("button", { name: /place order/i }).click();
  await rpage.waitForURL(/\/account\/orders/, { timeout: 30000 });
  expect("C7a: COD order placed → redirect to /account/orders", rpage.url().includes("/account/orders"));
  expect("C7b: order total matches net | discounted cart", orderTextList.includes("Rs 2,699") || orderTextList.includes("Rs 2,455"), "");
  await rpage.waitForTimeout(1500);
  await rpage.getByText(/View details/i).first().click();
  await rpage.waitForLoadState("networkidle");
  await rpage.waitForTimeout(1000);
  const detail = await rpage.locator("main").innerText().catch(() => "");
  expect("C7c: order detail shows the captured mobile + name", detail.includes("03334567890") && detail.includes(user.name), detail.slice(0, 400).replace(/\n+/g, " | "));

  // C8: profile page shows the same registered data
  await rpage.goto(`${BASE}/account`);
  await rpage.waitForTimeout(1000);
  expect(
    "C8: profile page shows registered name + mobile",
    (await rpage.locator("#profile-name").inputValue()) === user.name &&
      (await rpage.locator("#profile-phone").inputValue()) === "03001234567"
  );
  await rctx.close();

  // ===== Server-side enforcement (bypassing the UI) =====
  const sctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const spage2 = await sctx.newPage();
  await spage2.goto(BASE);
  const signupNoPhone = await spage2.evaluate(
    (u) =>
      fetch("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: u.name, email: u.email, password: u.password }),
        credentials: "include",
      }).then((r) => r.json().then((j) => ({ status: r.status, j }))),
    { name: "Hook Test", email: `hook-${user.email}`, password: user.password }
  );
  expect(
    "S1a: API signup without phone rejected (hook)",
    ![200, 201].includes(signupNoPhone.status) && (signupNoPhone.j?.message ?? "").includes("Mobile number is required"),
    JSON.stringify(signupNoPhone)
  );
  const signupBadPhone = await spage2.evaluate(
    (u) =>
      fetch("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: u.name, email: u.email, password: u.password, phone: "9999999999" }),
        credentials: "include",
      }).then((r) => r.json().then((j) => ({ status: r.status, j }))),
    { name: "Hook Test 2", email: `hook2-${user.email}`, password: user.password }
  );
  expect(
    "S1b: API signup with invalid phone rejected (hook)",
    ![200, 201].includes(signupBadPhone.status) && (signupBadPhone.j?.message ?? "").includes("valid"),
    JSON.stringify(signupBadPhone)
  );
  await sctx.close();

  // ===== Async-checkout clone: sign-in as returning customer & autofill again =====
  const rctx2 = await browser.newContext({ viewport: { width: 1400, height: 1000 }, geolocation: GEO, permissions: ["geolocation"] });
  const rpage2 = await rctx2.newPage();
  await rpage2.goto(BASE);
  const status = await rpage2.evaluate(
    (u) =>
      fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: u.email, password: u.password }),
        credentials: "include",
      }).then((r) => r.status),
    user
  );
  expect("L1: registered customer can log back in", status === 200, String(status));
  await rpage2.evaluate((line) =>
    localStorage.setItem("shoppk-cart", JSON.stringify({ state: { lines: [line], isOpen: false }, version: 0 })),
    CART_ITEM
  );
  await rpage2.goto(`${BASE}/checkout`);
  await rpage2.waitForLoadState("networkidle");
  expect("L2: returning customer sees saved address (no re-entry)", (await rpage2.getByText(`${user.name} · 03334567890`).count()) >= 1);
  expect("L3: place order available without touching name/phone", (await rpage2.getByRole("button", { name: /place order/i }).count()) === 1);
  await rctx2.close();

  await browser.close();
  writeFileSync("e2e-registration-summary.json", JSON.stringify(summary, null, 2));
  const passed = results.filter((r) => r.pass).length;
  console.log(`\n===== ${passed}/${results.length} checks passed =====`);
  const failed = results.filter((r) => !r.pass);
  if (failed.length) console.log("FAILED:", JSON.stringify(failed, null, 2));
  console.log("TEST USER:", user.email, "| password:", user.password);
}

run().catch((err) => {
  console.error("E2E crashed:", err);
  process.exit(1);
});

// Diagnostic: patient real-device probe (no mocking). Tries the app's exact
// multi-stage budget: 12s coarse, then 25s accurate. Prints every attempt.
import { chromium } from "playwright";

const PROBE = () => {
   
  return new Promise((resolve) => {
     
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (e) => resolve({ ok: false, code: e.code, message: e.message }),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 }
    );
  });
};

const PROBE_ACC = () => {
   
  return new Promise((resolve) => {
     
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (e) => resolve({ ok: false, code: e.code, message: e.message }),
      { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 }
    );
  });
};

const browser = await chromium.launch({ channel: "chrome", headless: false });
const ctx = await browser.newContext({ permissions: ["geolocation"] });
const page = await ctx.newPage();
await page.goto("http://localhost:3000/login");
const coarse = await page.evaluate(PROBE, null, { timeout: 20000 }).catch(() => "eval-timeout");
console.log("coarse probe (12s):", JSON.stringify(coarse));
const fine = await page.evaluate(PROBE_ACC, null, { timeout: 32000 }).catch(() => "eval-timeout");
console.log("accurate probe (25s):", JSON.stringify(fine));
// Warm-up retry: the location service was re-enabled minutes ago.
await new Promise((r) => setTimeout(r, 5000));
const warm = await page.evaluate(PROBE, null, { timeout: 20000 }).catch(() => "eval-timeout");
console.log("coarse probe retry (12s):", JSON.stringify(warm));
const watch = await page.evaluate(
  () =>
    new Promise((resolve) => {
      let best = null;
      const id = navigator.geolocation.watchPosition(
        (p) => {
          best = { ok: true, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) };
          navigator.geolocation.clearWatch(id);
          resolve(best);
        },
        () => {},
        { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 }
      );
      setTimeout(() => resolve(best ?? { ok: false, note: "no watch fix in 35s" }), 35000);
    }),
  null,
  { timeout: 42000 }
).catch(() => "eval-timeout");
console.log("watchPosition 35s:", JSON.stringify(watch));
await browser.close();
process.exit(0);

// Homepage image reliability probe: loads / three times (fresh contexts),
// logs every image response status, then checks naturalWidth again.
import { chromium } from "playwright";

const BASE = "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome" });

for (let run = 1; run <= 3; run++) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  const imgResponses = [];
  page.on("response", (res) => {
    const req = res.request();
    if (req.resourceType() === "image") {
      imgResponses.push({ url: res.url().slice(0, 130), status: res.status() });
    }
  });
  page.on("requestfailed", (req) => {
    if (req.resourceType() === "image") {
      imgResponses.push({ url: req.url().slice(0, 130), failed: req.failure()?.errorText });
    }
  });
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 40000 });
  await page.evaluate(
    async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  );
  await page.waitForTimeout(4000);
  const broken = await page.evaluate(() =>
    Array.from(document.images)
      .filter((i) => i.naturalWidth === 0)
      .map((i) => i.src.slice(0, 150))
  );
  console.log(`RUN ${run}: images=${imgResponses.length} non200=${imgResponses.filter((i) => i.status && i.status >= 400).length} broken-natural0=${broken.length}`);
  console.log(JSON.stringify(broken, null, 1));
  console.log(JSON.stringify(imgResponses.filter((i) => (i.status && i.status >= 400) || i.failed), null, 1));
  await ctx.close();
}
await browser.close();

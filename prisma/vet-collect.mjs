// Fetches image candidates per product via Openverse, preferring clean
// stock-photo sources (stocksnap) before general results, downloads thumbs
// and prepares manifest + per-product strips for visual vetting.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const VET = path.join(ROOT, "vet");
fs.mkdirSync(VET, { recursive: true });
const UA = { "User-Agent": "ShopPK-seed-image-collector/1.0" };

const ALTS = {
  "PowerTrek Fast Charger 65W": ["smartphone charger", "usb cable"],
  "NovaBook 14 Ultrabank Laptop": ["laptop", "macbook desk"],
  "SoundWave Bluetooth Party Speaker": ["speaker", "boombox"],
  "4K Action Camera Pro": ["gopro", "camera gears"],
  "ZoomCam Kids Tablet 10": ["reading tablet", "half tablet", "screen gadget"],
  "SmartFone X7 Pro 8GB/256GB": ["cellphone", "iphone", "phone screen"],
  "AeroTab Mini 8 Tablet": ["tablet screen", "digital tablet", "ebook reader"],
  "Forge Denim Jacket": ["denim jacket", "jeans jacket"],
  "EveryDay Polo Pack (2 pcs)": ["clothing store", "polo shirt", "shirt retail"],
  "Shalwar Kameez Cotton Trio": ["saree", "ethnic dress", "traditional asian dress"],
  "GlowStep Block Heels": ["stilettos", "shoes fashion feet"],
  "Vortex Susaji Juicer Blender": ["juicer blender", "smoothie blender"],
  "Nordic 24-Pc Dinner Set": ["dinner set", "ceramic dishes"],
  "LuxeFoam Mattress Queen": ["mattress", "bedding"],
  "PureLock Shampoo Repair": ["cosmetics bottles", "spa bottles", "beauty products"],
  "Men's Beard Grooming Kit": ["beard oil", "shaving brush"],
  "TrailPulse Cycling Helmet": ["cycling race", "bicycle riding"],
  "BrickTown 480-Pc Building Set": ["lego", "lego pile", "colorful bricks"],
  "CuddleCloud Baby Romper 3-Pack": ["baby romper", "baby bodysuit"],
  "RocketBot Remote Control Car": ["radio controlled car", "toy car"],
  "TrackStar Yoga Mat 6mm": ["yoga mat", "yoga exercise mat"],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function search(keyword, extra = "") {
  const out = [];
  for (let page = 1; page <= 3; page++) {
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(keyword)}&page_size=20&page=${page}${extra}`;
        const res = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) });
        if (res.status === 429) { console.log("  429, waiting 45s"); await sleep(45000); continue; }
        if (!res.ok) { console.log(`  ${res.status}, waiting 12s`); await sleep(12000); continue; }
        const data = await res.json();
        const rows = (data.results ?? [])
          .filter((r) => typeof r.url === "string" && r.url.startsWith("https://"))
          .map((r) => ({ url: r.url, source: r.source }));
        out.push(...rows);
        if (rows.length < 20) break;
      } catch { await sleep(1500); }
      await sleep(700);
    }
  }
  return out;
}

const current = JSON.parse(fs.readFileSync(path.join(ROOT, "product-images.json"), "utf8"));
const usedUrls = new Set(Object.values(current).flat().map((u) => u.split("?")[0]));
const manifestPath = path.join(ROOT, "vet-manifest.json");
const manifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  : {};

const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ALTS);
for (const product of want) {
  const kws = ALTS[product];
  console.log(`\n== ${product} ("${kws[0]}")`);
  const seen = new Set();
  const cands = [];
  for (const extra of ["&source=stocksnap&extension=jpg", ""]) {
    for (const kw of kws) {
      for (const c of await search(kw, extra)) {
        if (cands.length >= 8) break;
        const key = c.url.split("?")[0];
        if (seen.has(key) || usedUrls.has(key)) continue;
        seen.add(key);
        if (!/\.jpe?g|\.png|\.webp|\?/.test(key)) continue;
        cands.push(c);
      }
      if (cands.length >= 8) break;
      await sleep(900);
    }
    if (cands.length >= 6) break;
    await sleep(1200);
  }
  const fresh = cands.slice(0, 6);
  if (!fresh.length) { console.log("  (none)"); continue; }
  manifest[product] = fresh.map((c, i) => ({ i: i + 1, url: c.url, source: c.source }));
  for (const c of manifest[product]) console.log(`  ${c.i} [${c.source}] ${c.url.slice(0, 100)}`);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
}

// Download candidates for the manifest
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
for (const [product, list] of Object.entries(manifest)) {
  const dir = path.join(VET, slug(product));
  fs.mkdirSync(dir, { recursive: true });
  for (const c of list) {
    const dest = path.join(dir, `${c.i}.jpg`);
    try {
      const res = await fetch(c.url, { headers: UA, signal: AbortSignal.timeout(30000) });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !type.startsWith("image/")) { console.log(`  ${c.i} rejected (${res.status} ${type})`); fs.unlinkSync(dest); continue; }
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    } catch (e) { console.log(`  ${c.i} fail: ${e.message}`); }
    await sleep(200);
  }
  console.log(`strip ready: "${product}" (${list.length} candidates)`);
}

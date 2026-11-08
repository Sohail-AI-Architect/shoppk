// Applies visually vetted picks (candidate index per product, from the strips
// in prisma/vet-strips/) into product-images.json using vet-manifest.json URLs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "vet-manifest.json"), "utf8"));
const images = JSON.parse(fs.readFileSync(path.join(ROOT, "product-images.json"), "utf8"));

const picks = {
  "PowerTrek Fast Charger 65W": [1, 2, 3],
  "NovaBook 14 Ultrabank Laptop": [3, 5, 2],
  "SoundWave Bluetooth Party Speaker": [3, 6, 2],
  "4K Action Camera Pro": [1, 4, 5],
  "Forge Denim Jacket": [6, 2, 1],
  "Vortex Susaji Juicer Blender": [2, 3, 5],
  "Nordic 24-Pc Dinner Set": [5, 2, 3],
  "LuxeFoam Mattress Queen": [2, 3, 1],
  "Men's Beard Grooming Kit": [1, 4, 3],
  "CuddleCloud Baby Romper 3-Pack": [2, 3, 6],
  "RocketBot Remote Control Car": [1, 2, 3],
  "TrackStar Yoga Mat 6mm": [2, 4, 5],
  "SmartFone X7 Pro 8GB/256GB": [1, 5, 2],
  "AeroTab Mini 8 Tablet": [1, 4, 2],
  "ZoomCam Kids Tablet 10": [5, 2, 6],
  "Shalwar Kameez Cotton Trio": [2, 1, 3],
  "GlowStep Block Heels": [2, 4, 1],
  "PureLock Shampoo Repair": [4, 6, 3],
  "TrailPulse Cycling Helmet": [2, 4, 5],
  "BrickTown 480-Pc Building Set": [1, 2, 4],
  "EveryDay Polo Pack (2 pcs)": [6, 4, 3],
};

let applied = 0;
for (const [product, idxs] of Object.entries(picks)) {
  const cands = manifest[product];
  if (!cands) { console.error(`no manifest for: ${product}`); process.exitCode = 1; continue; }
  const urls = idxs.map((i) => {
    const c = cands.find((x) => x.i === i);
    if (!c) { console.error(`missing  candidate ${i} for: ${product}`); process.exitCode = 1; return null; }
    return c.url;
  });
  if (urls.some((u) => u === null) || new Set(urls).size !== 3) continue;
  images[product] = urls;
  applied++;
  console.log(`${product}: ${urls.map((u) => u.split("/").pop()).join(", ")}`);
}
if (applied === Object.keys(picks).length) {
  fs.writeFileSync(path.join(ROOT, "product-images.json"), JSON.stringify(images, null, 2));
  console.log(`applied ${applied}/${Object.keys(picks).length} picks to product-images.json`);
} else {
  console.error(`only ${applied} applied; product-images.json NOT written`);
}

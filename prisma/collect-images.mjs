// Collector: builds prisma/product-images.json with 3 verified, subject-relevant
// image URLs per product name. Queries api.openverse.org (no key needed for our
// scale), verifies each candidate URL actually serves a raster image.
//
// Run: node prisma/collect-images.mjs
// Output: prisma/product-images.json  ({ "<product name>": [url,url,url] })
//
// Re-runnable: results for products already present in the output file are kept.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "product-images.json");
const UA = { "User-Agent": "ShopPK-seed-image-collector/1.0" };

// product name -> [primary keyword, ...fallback keywords]
const KEYWORDS = {
  "Galaxy Pro Wireless Earbuds": ["wireless earbuds", "earphones"],
  "PowerTrek Fast Charger 65W": ["usb charger", "phone charger"],
  "NovaBook 14 Ultrabank Laptop": ["laptop computer", "macbook"],
  "SoundWave Bluetooth Party Speaker": ["bluetooth speaker", "portable speaker"],
  "4K Action Camera Pro": ["action camera", "gopro"],
  "SmartFone X7 Pro 8GB/256GB": ["android smartphone", "smartphone"],
  "AeroTab Mini 8 Tablet": ["tablet computer", "ipad"],
  "TurboScribe Smartwatch Fit": ["smartwatch"],
  "Clarity Pro Smartphone Case Kit": ["iphone case", "phone case"],
  "ZoomCam Kids Tablet 10": ["tablet computer", "kindle tablet"],
  "Classic Oxford Cotton Shirt": ["dress shirt", "white shirt"],
  "SneakPeak Running Shoes": ["running shoes", "sneakers"],
  "Forge Denim Jacket": ["denim jacket", "jeans jacket"],
  "EveryDay Polo Pack (2 pcs)": ["polo shirt"],
  "Ruffle Chiffon Lawn Dress Dairy": ["chiffon dress", "evening dress"],
  "Pearlite Handbag Leather": ["handbag", "leather handbag"],
  "Shalwar Kameez Cotton Trio": ["indian fashion", "south asian dress"],
  "GlowStep Block Heels": ["high heels", "block heels"],
  "Air Fryer XL 5.5L": ["air fryer", "airfryer"],
  "Vortex Susaji Juicer Blender": ["blender", "juice blender"],
  "Nordic 24-Pc Dinner Set": ["porcelain dishes", "dinner plates"],
  "LuxeFoam Mattress Queen": ["mattress", "bed bedroom"],
  "GlowLamp Smart LED Strip 5m": ["led strip", "rgb led"],
  "Glowboost Vitamin C Serum": ["face serum", "skincare"],
  "PureLock Shampoo Repair": ["shampoo bottle", "shampoo"],
  "Velvet Matte Lipstick Trio": ["lipstick", "cosmetics makeup"],
  "Men's Beard Grooming Kit": ["beard care", "beard oil"],
  "FlexCore Adjustable Dumbbells 20kg": ["dumbbells", "gym weights"],
  "TrackStar Yoga Mat 6mm": ["yoga mat", "yoga"],
  "TrailPulse Cycling Helmet": ["bicycle helmet", "cycling helmet"],
  "BrickTown 480-Pc Building Set": ["lego blocks", "building blocks toy"],
  "CuddleCloud Baby Romper 3-Pack": ["baby clothes", "baby romper"],
  "RocketBot Remote Control Car": ["remote control car", "toy car"],
  "Sindh Basmati Rice 5kg": ["basmati rice", "rice grains"],
  "Golden Tea Mix Chai 900g": ["loose tea leaves", "chai"],
  "Cold Pressed Olive Oil 1L": ["olive oil", "olive oil bottle"],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function looksLikeImage(u) {
  return /\.(jpe?g|png|webp)(\?|$)/i.test(u) || /[0-9_a-f]{8}(?:_|\.)[0-9a-f]+(\?|$)/.test(u);
}

async function verify(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        method: "HEAD",
        headers: UA,
        signal: AbortSignal.timeout(20000),
      });
      const type = res.headers.get("content-type") ?? "";
      if (res.ok && type.startsWith("image/") && !type.includes("svg") && !type.includes("gif")) {
        return true;
      }
      return false;
    } catch {
      await sleep(400 * (attempt + 1));
    }
  }
  return false;
}

async function searchOpenverse(keyword) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(keyword)}&page_size=12`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      const remaining = {
        day: res.headers.get("x-ratelimit-remaining-day"),
        hour: res.headers.get("x-ratelimit-remaining-hour"),
      };
      if (res.status === 429) {
        console.log(`  429 for "${keyword}", waiting 60s (remaining day=${remaining.day} hour=${remaining.hour})`);
        await sleep(60000);
        continue;
      }
      if (!res.ok) return [];
      const data = await res.json();
      const candidates = (data.results ?? [])
        .map((r) => r.url)
        .filter((u) => typeof u === "string" && u.startsWith("https://"));
      // Prefer stable flickr CDN; fall back to others in original order.
      const ordered = [
        ...candidates.filter((u) => u.includes(".staticflickr.com")),
        ...candidates.filter((u) => !u.includes(".staticflickr.com")),
      ];
      return ordered.filter(looksLikeImage);
    } catch {
      await sleep(1500);
    }
  }
  return [];
}

async function main() {
  let map = {};
  try {
    map = JSON.parse(fs.readFileSync(OUT, "utf8"));
  } catch {
    map = {};
  }

  for (const [product, keywords] of Object.entries(KEYWORDS)) {
    if (map[product]?.length >= 3) continue;
    console.log(`Collecting: ${product} ("${keywords[0]}")`);
    const urls = new Set();
    for (const kw of keywords) {
      if (urls.size >= 3) break;
      const candidates = await searchOpenverse(kw);
      for (const u of candidates) {
        if (urls.size >= 3) break;
        if (urls.has(u)) continue;
        if (await verify(u)) {
          urls.add(u);
          console.log(`  ok: ${u.slice(0, 92)}`);
        } else {
          console.log(`  rejected: ${u.slice(0, 92)}`);
        }
        await sleep(200);
      }
      await sleep(1200); // be gentle with the API between keyword searches
    }
    const found = [...urls];
    if (found.length) {
      map[product] = found;
      console.log(`  -> ${found.length} image(s)`);
    } else {
      console.log(`  !! no verified images; leaving untouched for next run`);
    }
    fs.writeFileSync(OUT, JSON.stringify(map, null, 2));
  }

  const done = Object.values(map).filter((v) => v.length >= 3).length;
  console.log(`\nDone. ${done}/${Object.keys(KEYWORDS).length} products have 3+ images in ${OUT}`);
}

main();

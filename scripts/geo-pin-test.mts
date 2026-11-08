// Validates src/lib/geo.ts address mapping against real PK locations via the
// live geocoding chain (Nominatim falls back to BigDataCloud). Test vectors
// only — they are never stored or used as a customer's detected location.
import { reverseGeocode, matchProvince } from "../src/lib/geo";
import { PK_PROVINCES } from "../src/lib/provinces";

const SPOTS = [
  { name: "Gulshan-e-Iqbal, Karachi", lat: 24.929346, lng: 67.079616 },
  { name: "DHA Phase 5, Karachi", lat: 24.820556, lng: 67.042222 },
  { name: "Saddar, Karachi", lat: 24.854700, lng: 67.032000 },
  { name: "Lahore (Gulberg)", lat: 31.520400, lng: 74.358700 },
  { name: "Islamabad (F-6)", lat: 33.725000, lng: 73.046000 },
];

let pass = 0;
for (const spot of SPOTS) {
  try {
    const geo = await reverseGeocode({ lat: spot.lat, lng: spot.lng });
    const prov = matchProvince(geo.rawProvince, PK_PROVINCES);
    const line = [
      `line1=${geo.line1 || "—"}`,
      `house=${geo.houseNumber || "—"}`,
      `street=${geo.street || "—"}`,
      `area=${geo.area || "—"}`,
      `block=${geo.block || "—"}`,
      `city=${geo.city || "—"}`,
      `district=${geo.district || "—"}`,
      `province=${prov ?? `${geo.rawProvince || "—"}(unmatched)`}`,
      `post=${geo.postalCode || "—"}`,
      `country=${geo.country || "—"}`,
    ].join(" | ");
    const cityOk = geo.city.length > 0;
    const provOk = prov !== null;
    const ctryOk = geo.country.toLowerCase().includes("pakistan");
    const ok = cityOk && provOk && ctryOk;
    // A provider that returns nothing useful for city/province is reported;
    // empty houseNumber/street/block are legitimate provider gaps, not bugs.
    console.log(`${ok ? "PASS" : "FAIL"} — ${spot.name} :: ${line} :: displayName=${geo.displayName}`);
    if (ok) pass += 1;
  } catch (err) {
    console.log(`FAIL — ${spot.name} :: ${err instanceof Error ? err.message : String(err)}`);
  }
}
console.log(`\n${pass}/${SPOTS.length} locations mapped with city+province+country.`);
process.exit(0);

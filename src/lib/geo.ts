// Browser geolocation + reverse geocoding helpers returning *structured*
// address components (house, street, area, block, city, district, province,
// postcode, country) so the checkout address form can be auto-filled in full.
//
// Geocoding provider chain:
//   1. Google Geocoding API (only when the Maps JS API is loaded w/ a key)
//   2. OpenStreetMap Nominatim (course: free, no key required)
//   3. BigDataCloud reverse-geocode-client (free, no key)
//
// All client-side only. Extra components the provider does not supply are
// left empty — never invented.

export type Coords = { lat: number; lng: number; accuracy?: number };

/** Gulshan-e-Iqbal, Karachi — map viewport centre only, never used as a detection result. */
export const FALLBACK_CENTER: Coords = { lat: 24.9263, lng: 67.0922 };

export type GeoLocationErrorKind =
  | "unsupported"
  | "permission"
  | "unavailable"
  | "timeout"
  | "unknown";

export class GeoLocationError extends Error {
  kind: GeoLocationErrorKind;
  constructor(kind: GeoLocationErrorKind, message: string) {
    super(message);
    this.name = "GeoLocationError";
    this.kind = kind;
  }
}

type WatchOptions = {
  enableHighAccuracy: boolean;
  timeout: number;
  maximumAge: number;
};

function requestPosition(options: WatchOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

/** Maps a raw GeolocationPositionError into our typed error. */
function toGeoError(error: GeolocationPositionError): GeoLocationError {
  if (error.code === error.PERMISSION_DENIED) {
    return new GeoLocationError(
      "permission",
      "Location permission is blocked. Please allow location access in your browser settings, then retry."
    );
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return new GeoLocationError(
      "unavailable",
      "Your device location is unavailable. Please check location services or select your location manually on the map."
    );
  }
  if (error.code === error.TIMEOUT) {
    return new GeoLocationError(
      "timeout",
      "Location detection is taking longer than expected. Please retry, or select your delivery location on the map."
    );
  }
  return new GeoLocationError(
    "unknown",
    "Could not detect your location. Please retry, or click the map to pin your address manually."
  );
}

/** Is the browser Geolocation API available at all (secure context implied). */
export function isGeolocationSupported(): boolean {
  return typeof navigator !== "undefined" && "geolocation" in navigator;
}

/**
 * Permission state where the Permissions API is supported ("granted",
 * "prompt", "denied"), otherwise "unknown". Knowing the state up front lets
 * the UI avoid pointless GPS calls when the user has already blocked access.
 */
export async function getGeolocationPermissionState(): Promise<
  "granted" | "prompt" | "denied" | "unknown"
> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unknown";
  try {
    const status = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    return status.state === "granted" || status.state === "denied" ? status.state : "prompt";
  } catch {
    return "unknown"; // Safari/Firefox quirks: just let getCurrentPosition decide
  }
}

/**
 * Detects the device position with a staged strategy that survives slow GPS:
 *
 *   Stage 1 — FAST: coarse positioning (Wi-Fi/cell, frequently cached by the
 *   browser so it resolves in well under a second indoors).
 *
 *   Stage 2 — ACCURATE: on a timeout OR an unavailable position (never on a
 *   permission error), waits patiently for a real GPS fix.
 *
 * Only real browser coordinates are returned — a failure in every stage is
 * surfaced as a typed error, never as fabricated or fallback coordinates.
 */
export async function getCurrentPosition(): Promise<Coords> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    throw new GeoLocationError(
      "unsupported",
      "Your browser does not support location detection. Please click the map to pin your address manually."
    );
  }

  const toFix = (position: GeolocationPosition): Coords => ({
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : undefined,
  });

  const fast: WatchOptions = { enableHighAccuracy: false, timeout: 12_000, maximumAge: 30_000 };
  const accurate: WatchOptions = { enableHighAccuracy: true, timeout: 25_000, maximumAge: 0 };

  let firstFailure: GeolocationPositionError | undefined;
  try {
    return toFix(await requestPosition(fast));
  } catch (error) {
    firstFailure = error as GeolocationPositionError;
    if (firstFailure.code === undefined) throw toGeoError(firstFailure);
    if (firstFailure.code === firstFailure.PERMISSION_DENIED) throw toGeoError(firstFailure);
  }

  // GPS can take 20s+ on a cold fix indoors: patient second stage.
  try {
    return toFix(await requestPosition(accurate));
  } catch (error) {
    const second = error as GeolocationPositionError;
    // Report the more informative of the two failures (unavailable > timeout).
    if (second.code !== second.POSITION_UNAVAILABLE && firstFailure?.code === firstFailure.POSITION_UNAVAILABLE) {
      throw toGeoError(firstFailure);
    }
    throw toGeoError(second);
  }
}

// ---------------------------------------------------------------------------
// Accuracy refinement (watchPosition)
// ---------------------------------------------------------------------------

export type RefinementHandle = { stop: () => void };

/**
 * After the first fix, keeps watching for a *materially better* GPS fix
 * (mostly for coarse stage-1 results) and stops as soon as accuracy is good
 * enough, the patience window elapses, or the caller calls stop(). Returns
 * null when the first fix is already accurate (nothing to refine).
 *
 * The caller is responsible for ignoring/stopping updates that are stale
 * (e.g. the user moved the pin manually after starting the watch).
 */
export function startAccuracyRefinement(
  first: Coords,
  onUpdate: (better: Coords) => void,
  opts?: { patienceMs?: number; goodEnoughMeters?: number }
): RefinementHandle | null {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return null;

  const goodEnough = opts?.goodEnoughMeters ?? 35;
  const patienceMs = opts?.patienceMs ?? 20_000;
  const firstAccuracy = typeof first.accuracy === "number" ? first.accuracy : Number.POSITIVE_INFINITY;
  if (firstAccuracy <= goodEnough) return null; // already precise — skip the watch

  let best = firstAccuracy;
  let done = false;
  let patienceTimer: ReturnType<typeof setTimeout> | null = null;

  const stop = () => {
    if (done) return;
    done = true;
    if (patienceTimer) clearTimeout(patienceTimer);
    navigator.geolocation.clearWatch(watchId);
  };

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      if (done) return;
      const accuracy = position.coords.accuracy;
      const next: Coords = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: Number.isFinite(accuracy) ? accuracy : undefined,
      };
      // Materially better only (>=15% gain): avoids jitter-driven churn.
      if (Number.isFinite(accuracy) && accuracy < best * 0.85) {
        best = accuracy;
        onUpdate(next);
        if (accuracy <= goodEnough) stop();
      }
    },
    () => stop(), // watch errors (incl. timeout slice) end the refinement quietly
    { enableHighAccuracy: true, timeout: patienceMs, maximumAge: 0 }
  );

  patienceTimer = setTimeout(stop, patienceMs);
  return { stop };
}

// ---------------------------------------------------------------------------
// Structured reverse geocoding
// ---------------------------------------------------------------------------

export type GeocodedAddress = {
  /** House / building number ("" if the provider does not supply one). */
  houseNumber: string;
  /** Street / road name. */
  street: string;
  /** Neighbourhood / area / localitiy (e.g. Gulshan-e-Iqbal). */
  area: string;
  /** Block / sector (e.g. "Block 5", "G-11") when recognizable. */
  block: string;
  city: string;
  district: string;
  /** Raw province name from the provider (needs matchProvince for the UI). */
  rawProvince: string;
  postalCode: string;
  country: string;
  /** Full formatted address from the provider (for display / debugging). */
  displayName: string;
  /**
   * Convenience: composed "street" line — house number, street and block.
   * Never contains invented data; falls back to the address area/first parts.
   */
  line1: string;
};

type NominatimAddress = {
  house_number?: string;
  house_name?: string;
  building?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  housing?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
  country_code?: string;
};

/**
 * Nominatim data for Pakistan often reports an administrative *unit* as the
 * city (e.g. "Karachi Division", "Quetta City Tehsil", "Gulshan-e-Iqbal
 * Town"). Strip those trailing unit names so the City field shows the actual
 * place ("Karachi", "Quetta", "Gulshan-e-Iqbal").
 */
function cleanCity(name: string): string {
  return name
    .replace(/\s+(City\s+Tehsil|City\s+District|Tehsil|Division|District|Subdivision)$/i, "")
    .trim();
}

/** Recognize Pakistani block/sector labels inside a locality-ish value. */
function blockLike(value?: string): string {
  if (!value) return "";
  return /^(block|sector|phase)\b/i.test(value.trim()) ? value.trim() : "";
}

function nonEmpty(...values: (string | undefined)[]): string {
  for (const v of values) {
    const t = (v ?? "").trim();
    if (t) return t;
  }
  return "";
}

/** Compose a usable street line from structured parts (no invented data). */
export function composeLine1(geo: Pick<GeocodedAddress, "houseNumber" | "street" | "block" | "area" | "displayName">): string {
  const house = nonEmpty(geo.houseNumber);
  const street = nonEmpty(geo.street);
  const block = nonEmpty(geo.block);
  const main = [house, street].filter(Boolean).join(" ");
  let line1 = [main, block].filter(Boolean).join(", ");
  if (!line1) line1 = nonEmpty(geo.area) || firstParts(geo.displayName, 2);
  else if (nonEmpty(geo.area)) line1 = `${line1}, ${geo.area}`;
  return line1.trim();
}

/** Take the first `n` comma-separated parts of a display name. */
function firstParts(displayName: string, n: number): string {
  return nonEmpty(displayName.split(",").slice(0, n).join(",")) || "";
}

// Browsers ignore/override restricted header names, but a UA helps when the
// helper is used from non-browser contexts (tests, server-side prefills).
const UA_HEADERS = { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; ShopPKAddressPicker/1.0)" };

/**
 * Reverse geocodes coordinates into structured address parts.
 * - Primary: Google Geocoding (client) API via the Maps JavaScript API —
 *   accurate for PK postcodes/areas and English by default.
 * - Fallback: OpenStreetMap Nominatim, then BigDataCloud.
 * - Be polite: callers must debounce; each request is per-user (no bulk).
 */
export async function reverseGeocode(coords: Coords, signal?: AbortSignal): Promise<GeocodedAddress> {
  try {
    const viaGoogle = await googleReverse(coords);
    if (viaGoogle) return viaGoogle;
  } catch (error) {
    if (signal?.aborted) throw error;
    // Google unavailable/denied: fall through to the free providers below.
  }
  try {
    return await nominatimReverse(coords, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    return await bigdatacloudReverse(coords, signal);
  }
}

type GoogleAddressComponent = { long_name?: string; short_name?: string; types?: string[] };

type GoogleGeocodeResult = {
  formatted_address?: string;
  address_components?: GoogleAddressComponent[];
};

/** Pick the long name of the first component matching any of the given types. */
function pickComponent(components: GoogleAddressComponent[], ...types: string[]): string {
  for (const type of types) {
    const hit = components.find((c) => c.types?.includes(type));
    if (hit?.long_name) return hit.long_name;
  }
  return "";
}

function toGeo(houseNumber: string, street: string, area: string, block: string, city: string, district: string, rawProvince: string, postalCode: string, country: string, displayName: string): GeocodedAddress {
  const geo: GeocodedAddress = { houseNumber, street, area, block, city, district, rawProvince, postalCode, country, displayName, line1: "" };
  geo.line1 = composeLine1(geo);
  return geo;
}

/**
 * Map Google address components to a Pakistani structure.
 * Karachi layout: street_number + route + neighborhood (Block)
 * + sublocality/sublocality_2 (area) + sublocality_1 (district-ish)
 * + locality (city) + admin_1 (province) + postal_code.
 */
async function googleReverse(coords: Coords): Promise<GeocodedAddress | null> {
  const maps = (globalThis as { google?: { maps?: { Geocoder?: typeof google.maps.Geocoder } } }).google?.maps;
  const GeocoderCtor = maps?.Geocoder;
  if (!GeocoderCtor) return null;
  const results = await new Promise<GoogleGeocodeResult[]>((resolve, reject) => {
    const geocoder = new GeocoderCtor();
    geocoder.geocode(
      { location: { lat: coords.lat, lng: coords.lng }, language: "en" },
      (res, status) => {
        if (status === "OK" && Array.isArray(res) && res.length > 0) resolve(res);
        else reject(new Error(status || "geocoding failed"));
      }
    );
  });
  const result = results[0];
  const components = result.address_components ?? [];
  const houseNumber = pickComponent(components, "street_number", "premise", "subpremise");
  const street = pickComponent(components, "route", "street_address");
  const gArea1 = pickComponent(components, "neighborhood", "sublocality_level_3");
  const gArea2 = pickComponent(components, "sublocality_level_4", "sublocality_level_5");
  const gBlock = pickComponent(components, "sublocality_level_2");
  const district = pickComponent(components, "administrative_area_level_3", "administrative_area_level_2");
  const rawCity = pickComponent(components, "locality", "postal_town");
  const fallback = (result.formatted_address ?? "").split(",")[0]?.trim() ?? "";

  return toGeo(
    houseNumber,
    street,
    nonEmpty(gArea1, gArea2, gBlock),
    blockLike(gBlock) || blockLike(gArea1),
    cleanCity(rawCity) || fallback,
    district,
    pickComponent(components, "administrative_area_level_1"),
    pickComponent(components, "postal_code", "postal_code_prefix"),
    pickComponent(components, "country"),
    result.formatted_address ?? ""
  );
}

async function nominatimReverse(coords: Coords, signal?: AbortSignal): Promise<GeocodedAddress> {
  const url =
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}` +
    `&zoom=18&addressdetails=1&accept-language=en`;
  const res = await fetch(url, { signal, headers: UA_HEADERS });
  if (!res.ok) throw new Error(`Reverse geocoding failed (${res.status}).`);
  const data = (await res.json()) as {
    display_name?: string;
    address?: NominatimAddress;
  };
  const address = data.address ?? {};
  const houseNumber = nonEmpty(address.house_number, address.house_name, address.building);
  const street = nonEmpty(address.road, address.pedestrian, address.footway);
  const area = nonEmpty(address.neighbourhood, address.suburb, address.quarter, address.housing);
  // In PK OSM data a block/sector often lands on the same tags as an area —
  // lift it out when the value itself is block/sector shaped.
  const block = blockLike(area) || blockLike(address.city_district);
  const rawCity = nonEmpty(address.city, address.town, address.village, address.municipality);
  let district = cleanCity(nonEmpty(address.state_district, address.county));
  if (district && cleanCity(rawCity) && district.toLowerCase() === cleanCity(rawCity).toLowerCase()) district = "";

  return toGeo(
    houseNumber,
    street,
    block && area === block ? "" : area,
    block,
    cleanCity(rawCity),
    district,
    address.state ?? "",
    address.postcode ?? "",
    nonEmpty(address.country, address.country_code),
    data.display_name ?? ""
  );
}

type BigDataCloudResponse = {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  postcode?: string;
  countryName?: string;
};

/** Last-resort provider: city/province/postcode level only. */
async function bigdatacloudReverse(coords: Coords, signal?: AbortSignal): Promise<GeocodedAddress> {
  const url =
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.lat}` +
    `&longitude=${coords.lng}&localityLanguage=en`;
  const res = await fetch(url, { signal, headers: UA_HEADERS });
  if (!res.ok) throw new Error(`Reverse geocoding failed (${res.status}).`);
  const data = (await res.json()) as BigDataCloudResponse;
  const city = data.city || data.locality || "";

  return toGeo(
    "",
    "",
    "",
    "",
    cleanCity(city),
    "",
    data.principalSubdivision ?? "",
    data.postcode ?? "",
    data.countryName ?? "",
    [city, data.principalSubdivision, data.countryName].filter(Boolean).join(", ")
  );
}

/** Mapping helper: match a provider state/province value against a list of provinces. */
export function matchProvince(rawState: string, provinces: string[]): string | null {
  if (!rawState) return null;
  const state = rawState.toLowerCase().trim();
  const direct = provinces.find((p) => p.toLowerCase() === state);
  if (direct) return direct;
  const partial = provinces.find(
    (p) => state.includes(p.toLowerCase()) || p.toLowerCase().includes(state)
  );
  return partial ?? null;
}

/** Is a coordinate pair inside the valid range (lat -90..90, lng -180..180)? */
export function isValidCoords(coords: { lat: number | null; lng: number | null } | null | undefined): boolean {
  if (!coords) return false;
  const { lat, lng } = coords;
  return (
    lat !== null && lng !== null &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
  );
}

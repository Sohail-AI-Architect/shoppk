"use client";

// Checkout address locator: detects the customer's real GPS location (with
// accuracy), resolves it into structured address components, and AUTOMATICALLY
// fills the whole delivery form below the map. The customer only types their
// mobile number (and optionally apartment/landmark/house tweaks), then saves.
//
// Auto-fill rules:
//  - Everything the geocoder returned fills its field (overwrites earlier
//    auto-filled values from a previous pin).
//  - Fields the customer edited manually are never overwritten.
//  - Phone, apartment and landmark never come from the geocoder (always
//    user data) — phone is prefilled once from the logged-in profile.
//  - Missing components stay empty — never invented.
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LocateFixed, MapPin, Navigation, RefreshCw, User } from "lucide-react";
import { saveAddress } from "@/server/actions/address";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError, Spinner } from "@/components/ui/form";
import { toast } from "@/components/ui/dialog";
import MapPicker from "@/components/store/map-picker";
import { useLocationPicker } from "@/lib/use-location";
import { getGeolocationPermissionState } from "@/lib/geo";
import { composeLine1, isValidCoords, matchProvince } from "@/lib/geo";
import { isValidPkPhone, normalizePkPhone, PK_PHONE_INVALID_MSG } from "@/lib/phone";
import { PK_PROVINCES } from "@/lib/provinces";

type Draft = {
  recipientName: string;
  phone: string;
  houseNumber: string;
  apartment: string;
  street: string;
  area: string;
  block: string;
  landmark: string;
  city: string;
  district: string;
  province: string;
  postalCode: string;
  country: string;
};

function newDraft(userName?: string | null, userPhone?: string | null): Draft {
  return {
    recipientName: userName ?? "",
    phone: userPhone ?? "",
    houseNumber: "",
    apartment: "",
    street: "",
    area: "",
    block: "",
    landmark: "",
    city: "",
    district: "",
    province: "Punjab",
    postalCode: "",
    country: "",
  };
}

/** Fields the reverse geocoder may auto-fill (everything but user-only data). */
const GEO_FIELDS: (keyof Draft)[] = [
  "houseNumber",
  "street",
  "area",
  "block",
  "city",
  "district",
  "postalCode",
  "country",
];

function cap(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function AddressLocator({
  userName,
  userPhone,
  onSaved,
}: {
  userName?: string | null;
  userPhone?: string | null;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Draft>(() => newDraft(userName, userPhone));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, startSaving] = useTransition();
  const [autofilled, setAutofilled] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [successFlash, setSuccessFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mirror of `form` for reads inside side effects, plus manual-edit tracking.
  const formRef = useRef(form);
  useEffect(() => {
    formRef.current = form;
  }, [form]);
  const dirty = useRef<Set<keyof Draft>>(new Set());

  function update(field: keyof Draft, value: string) {
    dirty.current.add(field);
    setForm((f) => ({ ...f, [field]: value }));
  }

  const picker = useLocationPicker((geo, _coords, source) => {
    const f = formRef.current;
    const df = dirty.current;
    const next: Draft = {
      ...f,
      houseNumber: df.has("houseNumber") ? f.houseNumber : or_(geo.houseNumber),
      street: df.has("street") ? f.street : or_(geo.street),
      area: df.has("area") ? f.area : or_(geo.area),
      block: df.has("block") ? f.block : or_(geo.block),
      city: df.has("city") ? f.city : or_(geo.city),
      district: df.has("district") ? f.district : or_(geo.district),
      province: df.has("province")
        ? f.province
        : matchProvince(geo.rawProvince, PK_PROVINCES) ?? f.province,
      postalCode: df.has("postalCode") ? f.postalCode : or_(geo.postalCode),
      country: df.has("country") ? f.country : or_(geo.country),
    };
    const applied: string[] = [];
    if (geo.houseNumber && !df.has("houseNumber")) applied.push("house number");
    if (geo.street && !df.has("street")) applied.push("street");
    if (geo.area && !df.has("area")) applied.push("area");
    if (geo.block && !df.has("block")) applied.push("block");
    if (geo.city && !df.has("city")) applied.push("city");
    if (geo.district && !df.has("district")) applied.push("district");
    if (geo.rawProvince && !df.has("province")) applied.push("province");
    if (geo.postalCode && !df.has("postalCode")) applied.push("postal code");
    if (geo.country && !df.has("country")) applied.push("country");
    // Fix casing without touching partner state
    const sourceLabel = source === "gps" ? "your GPS location" : "the map pin";
    setForm(next);
    setAutofilled(
      applied.length > 0
        ? `${cap(applied.join(", "))} auto-filled from ${sourceLabel}`
        : `This pin didn't return address details for the form (source: ${sourceLabel}). Please check the fields below.`
    );
  });

  // Compose a full street line for the DB `line1` column from the fields.
  const composedLine1 = composeLine1({
    houseNumber: form.houseNumber,
    street: form.street,
    block: form.block,
    area: form.area,
    displayName: form.city ? `${form.area ? form.area + ", " : ""}${form.city}` : "",
  });

  // Try GPS detection once on arrival — but only when the browser reports
  // access is OK: on a first visit the one-time permission prompt resolves
  // through the detect() call itself, while an already-blocked permission is
  // surfaced instantly without a doomed GPS round-trip.
  const autoTried = useRef(false);
  useEffect(() => {
    if (autoTried.current) return;
    autoTried.current = true;
    const t = setTimeout(() => {
      void (async () => {
        const state = await getGeolocationPermissionState();
        if (state === "denied") {
          setPermissionBlocked(true);
          return;
        }
        await picker.detect();
      })();
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save() {
    const next: Record<string, string> = {};
    if (form.recipientName.trim().length < 2) next.recipientName = "Enter the recipient's full name";
    if (!isValidPkPhone(form.phone)) next.phone = PK_PHONE_INVALID_MSG;
    if (composedLine1.trim().length < 5) {
      next.line1 = "Add a street, block or area for the delivery address";
    }
    if (form.city.trim().length < 2) next.city = "Enter the city";
    if (!picker.coords || !isValidCoords(picker.coords)) {
      next.coords = "Pin a location on the map (or use your GPS) for delivery";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const line2 = [form.apartment.trim(), form.landmark.trim()].filter(Boolean).join(", ");
    startSaving(async () => {
      const res = await saveAddress({
        label: "Home",
        recipientName: form.recipientName.trim(),
        phone: normalizePkPhone(form.phone),
        line1: composedLine1.trim(),
        line2,
        houseNumber: form.houseNumber.trim(),
        area: form.area.trim(),
        block: form.block.trim(),
        city: form.city.trim(),
        district: form.district.trim(),
        province: form.province,
        postalCode: form.postalCode.trim(),
        country: form.country.trim(),
        latitude: picker.coords?.lat,
        longitude: picker.coords?.lng,
        isDefault: true,
      });
      if (res.ok) {
        toast("Location saved as your default delivery address");
        onSaved?.();
        router.refresh();
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        toast(res.error ?? "Could not save address", "error");
      }
    });
  }

  const detected = picker.coords !== null;

  /** Run detection and flash the success label on a real fix. */
  async function handleDetect() {
    setPermissionBlocked(false);
    const ok = await picker.detect();
    if (flashTimer.current) clearTimeout(flashTimer.current);
    if (ok) {
      setSuccessFlash(true);
      flashTimer.current = setTimeout(() => setSuccessFlash(false), 4000);
    } else {
      setSuccessFlash(false);
    }
  }

  useEffect(() => {
    return () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, []);

  const detectLabel = successFlash
    ? "Location detected successfully"
    : picker.geocoding
      ? "Getting your address..."
      : picker.locating
        ? "Detecting your location..."
        : "Use My Current Location";

  return (
    <div className="rounded-lg border border-dashed border-zinc-300 p-4" data-testid="address-locator">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
            <MapPin className="h-4 w-4 text-brand-600" /> Pin your delivery location
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Click “Use My Current Location” and the address form below fills in automatically.
          </p>
          {picker.locating && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500" data-testid="detecting">
              <Spinner className="h-3 w-3" /> Detecting your current location…
            </p>
          )}
          {picker.geocoding && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500" data-testid="geocoding">
              <Spinner className="h-3 w-3" /> Resolving your address…
            </p>
          )}
        </div>
        <Button
          size="sm"
          onClick={() => void handleDetect()}
          disabled={picker.locating}
          className="flex-shrink-0 gap-1.5"
          data-testid="detect-btn"
        >
          {successFlash ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
          {detectLabel}
        </Button>
      </div>

      {autofilled && (
        <p
          className="mb-2 flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-2 text-xs text-emerald-700"
          data-testid="autofill-success"
        >
          <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" /> {autofilled}
        </p>
      )}

      {(permissionBlocked || picker.error) && (
        <div className="mb-2 flex items-start justify-between gap-2 rounded-md bg-red-50 px-2.5 py-2 text-xs text-red-600">
          <span data-testid="geo-error">
            {permissionBlocked
              ? "Location permission is blocked. Please allow location access in your browser settings."
              : picker.error}
          </span>
          {!permissionBlocked && (
            <button
              type="button"
              onClick={() => void handleDetect()}
              disabled={picker.locating}
              className="flex flex-shrink-0 items-center gap-1 font-semibold hover:text-red-700"
              data-testid="geo-retry"
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          )}
        </div>
      )}
      {Object.keys(errors).length > 0 && Object.keys(errors).some((k) => k !== "phone" && k !== "recipientName") && (
        Object.entries(errors)
          .filter(([k]) => !["phone", "recipientName"].includes(k))
          .map(([k, message]) => <FieldError key={k} message={message} />)
      )}

      <div className="mt-3">
        <MapPicker
          value={picker.coords}
          onSelect={(c) => {
            // New pin selected → fresh auto-fill gets a clean slate for the
            // geocoder-managed fields (phone / apartment / landmark are
            // user-managed and never touched).
            for (const field of GEO_FIELDS) dirty.current.delete(field);
            setAutofilled(null);
            picker.pick(c, "map");
          }}
          heightClass="h-40"
        />
        {detected && (
          <p className="mb-2 mt-2 text-xs text-zinc-400" data-testid="coords">
            Pinned at {picker.coords!.lat.toFixed(6)}, {picker.coords!.lng.toFixed(6)}
            {picker.accuracy !== null && (
              <span data-testid="accuracy"> · GPS accuracy ±{picker.accuracy} m</span>
            )}{" "}
            — click the map or drag the pin to adjust.
          </p>
        )}
        {detected && picker.geocoding && (
          <p className="mb-2 flex items-center gap-1.5 text-xs text-zinc-500" data-testid="geocoding-2">
            <Spinner className="h-3 w-3" /> Fetching address details for this pin…
          </p>
        )}
      </div>

      <div className="mt-3 grid gap-3 border-t border-zinc-100 pt-3 sm:grid-cols-2">
        <div>
          <Label>Recipient name</Label>
          <div className="relative">
            <User className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-zinc-300" />
            <Input
              value={form.recipientName}
              onChange={(e) => update("recipientName", e.target.value)}
              placeholder="Full name"
              data-testid="recipient-name"
            />
          </div>
          {errors.recipientName && <FieldError message={errors.recipientName} />}
        </div>
        <div>
          <Label>Mobile phone</Label>
          <Input
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            placeholder="03001234567"
            inputMode="tel"
            data-testid="phone"
          />
          {errors.phone && <FieldError message={errors.phone} />}
        </div>
        <div>
          <Label>House / building no.</Label>
          <Input
            value={form.houseNumber}
            onChange={(e) => update("houseNumber", e.target.value)}
            placeholder="e.g. House A-24"
            data-testid="house-number"
          />
        </div>
        <div>
          <Label>Apartment / flat (optional)</Label>
          <Input
            value={form.apartment}
            onChange={(e) => update("apartment", e.target.value)}
            placeholder="Flat 402, Ali Tower"
            data-testid="apartment"
          />
        </div>
        <div className="sm:col-span-2">
          <Label>Street / road</Label>
          <Input
            value={form.street}
            onChange={(e) => update("street", e.target.value)}
            placeholder="e.g. Street 12"
            data-testid="street"
          />
        </div>
        <div>
          <Label>Area / neighbourhood</Label>
          <Input
            value={form.area}
            onChange={(e) => update("area", e.target.value)}
            placeholder="e.g. Gulshan-e-Iqbal"
            data-testid="area"
          />
        </div>
        <div>
          <Label>Block / sector</Label>
          <Input
            value={form.block}
            onChange={(e) => update("block", e.target.value)}
            placeholder="e.g. Block 5 / G-11"
            data-testid="block"
          />
        </div>
        <div className="sm:col-span-2">
          <Label>Landmark (optional)</Label>
          <Input
            value={form.landmark}
            onChange={(e) => update("landmark", e.target.value)}
            placeholder="Near Ali Tower"
            data-testid="landmark"
          />
        </div>
        <div>
          <Label>City</Label>
          <Input
            value={form.city}
            onChange={(e) => update("city", e.target.value)}
            placeholder="Karachi"
            data-testid="city"
          />
          {errors.city && <FieldError message={errors.city} />}
        </div>
        <div>
          <Label>District</Label>
          <Input
            value={form.district}
            onChange={(e) => update("district", e.target.value)}
            placeholder="e.g. Karachi Central"
            data-testid="district"
          />
        </div>
        <div>
          <Label>Province</Label>
          <select
            value={form.province}
            onChange={(e) => update("province", e.target.value)}
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            data-testid="province"
          >
            {PK_PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <Label>Postal code</Label>
          <Input
            value={form.postalCode}
            onChange={(e) => update("postalCode", e.target.value)}
            placeholder="75300"
            data-testid="postal-code"
          />
        </div>
        <div className="sm:col-span-2">
          <Label>Country</Label>
          <Input
            value={form.country}
            onChange={(e) => update("country", e.target.value)}
            placeholder="Pakistan"
            data-testid="country"
          />
        </div>
        <div className="sm:col-span-2">
          <Button onClick={save} disabled={saving} className="w-full gap-2" data-testid="save-btn">
            {saving ? <Spinner /> : <Navigation className="h-4 w-4" />}
            {saving ? "Saving…" : "Save as my default delivery address"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** "" stays "" (empty output => no invention). */
function or_(value: string): string {
  return value.trim();
}

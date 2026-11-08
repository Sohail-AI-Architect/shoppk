"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { MapPin, Plus, Pencil, Trash2, Star, Phone, X, LocateFixed } from "lucide-react";
import { saveAddress, updateAddress, deleteAddress, setDefaultAddress } from "@/server/actions/address";
import { Button } from "@/components/ui/button";
import { Input, Select, Label, FieldError, Badge, Separator, Spinner } from "@/components/ui/form";
import { Dialog, toast } from "@/components/ui/dialog";
import MapPicker from "@/components/store/map-picker";
import { useLocationPicker } from "@/lib/use-location";
import { matchProvince } from "@/lib/geo";
import { PK_PROVINCES } from "@/lib/provinces";
import type { CheckoutAddress } from "@/app/(store)/checkout/checkout-client";

const provinces = PK_PROVINCES;

type AddressForm = {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  province: string;
  postalCode: string;
  isDefault: boolean;
};

const empty: AddressForm = {
  label: "Home",
  recipientName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  province: "Punjab",
  postalCode: "",
  isDefault: false,
};

export function AddressManager({ addresses }: { addresses: CheckoutAddress[] }) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressForm>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const params = useSearchParams();
  const redirectTo = params.get("redirect");

  // --- Map / auto-detect-location state -------------------------------------
  const picker = useLocationPicker((geo) => {
    setForm((f) => ({
      ...f,
      line1: geo.line1 || f.line1,
      city: geo.city || f.city,
      province: matchProvince(geo.rawProvince, provinces) ?? f.province,
      postalCode: geo.postalCode || f.postalCode,
    }));
  });

  async function detectLocation() {
    const ok = await picker.detect();
    if (ok) toast("Location detected - address fields auto-filled", "success");
  }

  /** Closes the dialog and cancels any in-flight geocoding. */
  function closeDialog() {
    picker.cancel();
    setOpen(false);
  }

  function openNew() {
    setEditingId(null);
    setForm(empty);
    picker.clear();
    setErrors({});
    setOpen(true);
  }

  function openEdit(addr: CheckoutAddress) {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipientName: addr.recipientName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? "",
      city: addr.city,
      province: addr.province,
      postalCode: addr.postalCode ?? "",
      isDefault: addr.isDefault,
    });
    picker.clear();
    setErrors({});
    setOpen(true);
  }

  function submit() {
    setErrors({});
    start(async () => {
      const res = editingId
        ? await updateAddress(editingId, form)
        : await saveAddress(form);
      if (res.ok) {
        toast(editingId ? "Address updated" : "Address added");
        setOpen(false);
        router.refresh();
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        toast(res.error ?? "Could not save address", "error");
      }
    });
  }

  function remove(id: string) {
    if (!confirm("Delete this address?")) return;
    start(async () => {
      const res = await deleteAddress(id);
      if (res.ok) {
        toast("Address deleted");
        router.refresh();
      } else toast(res.error ?? "Could not delete", "error");
    });
  }

  function makeDefault(id: string) {
    start(async () => {
      const res = await setDefaultAddress(id);
      if (res.ok) router.refresh();
      else toast(res.error ?? "Could not update", "error");
    });
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        {redirectTo && (
          <p className="text-sm text-zinc-500">Select or add an address, then return to checkout.</p>
        )}
        <Button onClick={openNew} className="ml-auto gap-1.5">
          <Plus className="h-4 w-4" /> Add address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-14">
          <MapPin className="h-12 w-12 text-zinc-200" />
          <p className="text-sm text-zinc-500">No addresses saved yet</p>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => {
              openNew();
              void detectLocation();
            }}
          >
            <LocateFixed className="h-4 w-4" /> Detect my current location
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {addresses.map((addr) => (
            <div key={addr.id} className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-900">{addr.label}</span>
                  {addr.isDefault && <Badge tone="brand">Default</Badge>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(addr)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-brand-600" aria-label="Edit address">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => remove(addr.id)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete address">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="mt-1 text-sm text-zinc-700">{addr.recipientName}</p>
              <p className="text-xs text-zinc-500">
                <Phone className="mr-1 inline h-3 w-3" />
                {addr.phone}
              </p>
              <p className="mt-1.5 text-sm text-zinc-500">
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ""}, {addr.city}, {addr.province}
                {addr.postalCode ? ` · ${addr.postalCode}` : ""}
              </p>
              {!addr.isDefault && (
                <Button variant="link" size="sm" className="mt-1 h-auto px-0" onClick={() => makeDefault(addr.id)}>
                  <Star className="h-3.5 w-3.5" /> Set as default
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={open}
        onClose={closeDialog}
        title={editingId ? "Edit address" : "Add new address"}
        description="This address will be used for delivery."
        wide
      >
        <div className="mb-3 rounded-xl border border-zinc-200 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Label className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-brand-600" /> Pin on map
            </Label>
            <Button size="sm" variant="outline" onClick={detectLocation} disabled={picker.locating} className="gap-1.5">
              {picker.locating ? <Spinner /> : <LocateFixed className="h-4 w-4" />}
              {picker.locating ? "Detecting…" : "Use current location"}
            </Button>
          </div>
          {picker.geocoding ? (
            <p className="mb-1.5 flex items-center gap-1.5 text-xs text-zinc-500">
              <Spinner className="h-3 w-3" /> Fetching address details…
            </p>
          ) : picker.coords ? (
            <p className="mb-1.5 text-xs text-zinc-400">
              Pinned at {picker.coords.lat.toFixed(5)}, {picker.coords.lng.toFixed(5)} - click the map or drag the pin to adjust.
            </p>
          ) : (
            <p className="mb-1.5 text-xs text-zinc-400">
              Use current location or click the map to pin, and the address fields fill in automatically.
            </p>
          )}
          {picker.error && <p className="mb-1.5 text-xs text-red-600">{picker.error}</p>}
          <MapPicker value={picker.coords} onSelect={(c) => picker.pick(c)} className="relative" />
        </div>

        <div className="grid gap-4 pb-2 sm:grid-cols-2">
          <div>
            <Label>Address label</Label>
            <Select value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}>
              <option>Home</option>
              <option>Office</option>
              <option>Other</option>
            </Select>
          </div>
          <div>
            <Label>Recipient name</Label>
            <Input value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} placeholder="Full name" />
            {errors.recipientName && <FieldError message={errors.recipientName} />}
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03001234567" />
            {errors.phone && <FieldError message={errors.phone} />}
          </div>
          <div>
            <Label>City</Label>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Karachi" />
            {errors.city && <FieldError message={errors.city} />}
          </div>
          <div className="sm:col-span-2">
            <Label>Street address</Label>
            <Input value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} placeholder="House / flat, street, area" />
            {errors.line1 && <FieldError message={errors.line1} />}
          </div>
          <div className="sm:col-span-2">
            <Label>Apartment, landmark (optional)</Label>
            <Input value={form.line2} onChange={(e) => setForm({ ...form, line2: e.target.value })} placeholder="Near Ali Tower" />
          </div>
          <div>
            <Label>Province</Label>
            <Select value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })}>
              {provinces.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Postal code (optional)</Label>
            <Input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} placeholder="54000" />
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-600 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              className="h-4 w-4 rounded border-zinc-300 accent-brand-600"
            />
            Set as my default delivery address
          </label>
        </div>
        <Separator className="my-4" />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={closeDialog}>
            <X className="h-4 w-4" /> Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? <Spinner /> : editingId ? "Save changes" : "Add address"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

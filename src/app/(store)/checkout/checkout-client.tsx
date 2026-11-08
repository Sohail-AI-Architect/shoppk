"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, CreditCard, MapPin, Tag, ArrowLeft, Lock, PlusCircle } from "lucide-react";
import { useCartStore, cartSubtotal } from "@/store/cart";
import { formatPrice, FREE_SHIPPING_MINIMUM, SHIPPING_FEE } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { Button } from "@/components/ui/button";
import { Input, Label, Badge, Separator, Spinner } from "@/components/ui/form";
import { toast } from "@/components/ui/dialog";
import { checkoutAction, applyCoupon } from "@/server/actions/checkout";
import { AddressLocator } from "@/components/store/address-locator";
import { authClient } from "@/lib/auth-client";

export type CheckoutAddress = {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  houseNumber?: string | null;
  block?: string | null;
  area?: string | null;
  district?: string | null;
  city: string;
  province: string;
  postalCode: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
};

export default function CheckoutView({
  addresses,
  stripeEnabled,
  userName,
  userPhone,
}: {
  addresses: CheckoutAddress[];
  stripeEnabled: boolean;
  userName: string | null;
  userPhone: string | null;
}) {
  const router = useRouter();
  const lines = useCartStore((s) => s.lines);
  const clear = useCartStore((s) => s.clear);
  const hydrated = useHydrated();

  // _selectedId: ui choice; when nothing chosen (e.g. first address was just
  // auto-created by the locator) falls back to the default address.
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [selectedId, setSelectedId] = useState(defaultAddress?.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "STRIPE">("COD");
  const [couponInput, setCouponInput] = useState("");
  const [couponApplied, setCouponApplied] = useState<{ code: string; discount: number } | null>(null);
  const [placing, startPlacing] = useTransition();
  const [couponPending, startCoupon] = useTransition();
  const [addAddressOpen, setAddAddressOpen] = useState(false);
  const { data: session } = authClient.useSession();

  const addressId = selectedId || defaultAddress?.id || "";

  const subtotal = cartSubtotal(lines);
  const discount = couponApplied?.discount ?? 0;
  const shipping =
    subtotal >= FREE_SHIPPING_MINIMUM ? 0 : subtotal === 0 ? 0 : SHIPPING_FEE;
  const shippingLabel = shipping === 0 && subtotal > 0 ? "Free" : formatPrice(shipping);
  const total = Math.max(0, subtotal - discount) + shipping;

  if (!hydrated) {
    return <div className="container-page py-20 text-center text-sm text-zinc-400">Loading checkout…</div>;
  }

  if (lines.length === 0) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-lg font-medium text-zinc-600">Your cart is empty</p>
        <Button className="mt-4" onClick={() => router.push("/products")}>
          Continue shopping
        </Button>
      </div>
    );
  }

  function summarizeAddress(a: CheckoutAddress) {
    return [a.houseNumber, a.area, a.district, a.line2, a.city, a.province]
      .filter((v) => Boolean(v && String(v).trim()))
      .join(", ");
  }
  void summarizeAddress;

  function onApplyCoupon() {
    if (!couponInput.trim()) return;
    startCoupon(async () => {
      const res = await applyCoupon({ code: couponInput.trim().toUpperCase(), subtotal });
      if (res.ok && res.discount !== undefined) {
        setCouponApplied({ code: couponInput.trim().toUpperCase(), discount: res.discount });
        toast(`Coupon applied — saving ${formatPrice(res.discount)}`);
      } else {
        setCouponApplied(null);
        toast(res.reason ?? "Invalid coupon", "error");
      }
    });
  }

  function placeOrder() {
    if (addresses.length === 0 || !addressId) {
      toast("Please add a delivery address first", "error");
      return;
    }
    startPlacing(async () => {
      const res = await checkoutAction({
        items: lines.map((l) => ({
          productId: l.productId,
          productVariantId: l.variantId ?? null,
          quantity: l.quantity,
        })),
        addressId,
        paymentMethod,
        couponCode: couponApplied?.code ?? "",
        notes: "",
      });
      if (res.error) {
        toast(res.error, "error");
        // Sync stock state by reloading prices
        router.refresh();
        return;
      }
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl; // redirect to Stripe
        return;
      }
      clear();
      toast("Order placed successfully!");
      router.push("/account/orders");
    });
  }

  return (
    <div className="container-page py-6">
      <h1 className="mb-6 text-2xl font-bold text-zinc-900">Checkout</h1>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {!session?.user && (
            <section className="rounded-xl border border-brand-200 bg-brand-50 p-5">
              <p className="font-medium text-zinc-900">Log in for a faster checkout</p>
              <p className="mt-1 text-sm text-zinc-600">
                Use your saved addresses and track all your orders.
              </p>
              <Button className="mt-3" onClick={() => router.push("/login?redirect=/checkout")}>
                Log in
              </Button>
            </section>
          )}

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-zinc-900">
              <MapPin className="h-5 w-5 text-brand-600" /> Delivery Address
            </h2>

            {addresses.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    data-testid={`address-card-${addr.id}`}
                    onClick={() => setSelectedId(addr.id)}
                    className={cn(
                      "rounded-lg border p-4 text-left text-sm transition-all",
                      addressId === addr.id
                        ? "border-brand-500 bg-brand-50 ring-1 ring-brand-400"
                        : "border-zinc-200 hover:border-zinc-300"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-zinc-900">{addr.label}</span>
                      {addr.isDefault && <Badge>Default</Badge>}
                    </div>
                    <p className="mt-1 text-zinc-600">
                      {addr.recipientName} · {addr.phone}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {[addr.houseNumber, addr.area, addr.district, addr.line2, addr.city, addr.province]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {addresses.length > 0 && (
              <button
                type="button"
                data-testid="add-new-address"
                onClick={() => setAddAddressOpen(true)}
                className="flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                <PlusCircle className="h-4 w-4" /> Pin a new location on the map
              </button>
            )}

            {(addresses.length === 0 || addAddressOpen) && (
              <div className={cn(addresses.length > 0 && "mt-4")}>
                <AddressLocator
                  userName={userName}
                  userPhone={userPhone}
                  onSaved={() => {
                    setAddAddressOpen(false);
                    router.refresh();
                  }}
                />
              </div>
            )}
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-zinc-900">
              <CreditCard className="h-5 w-5 text-brand-600" /> Payment Method
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("COD")}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-4 text-left transition-all",
                  paymentMethod === "COD"
                    ? "border-brand-500 bg-brand-50 ring-1 ring-brand-400"
                    : "border-zinc-200 hover:border-zinc-300"
                )}
              >
                <Banknote className="mt-0.5 h-6 w-6 text-emerald-600" />
                <div>
                  <p className="font-bold text-zinc-900">Cash on Delivery</p>
                  <p className="text-xs text-zinc-500">Pay in cash when your parcel arrives</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => stripeEnabled && setPaymentMethod("STRIPE")}
                disabled={!stripeEnabled}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-4 text-left transition-all",
                  !stripeEnabled && "cursor-not-allowed opacity-50",
                  paymentMethod === "STRIPE"
                    ? "border-brand-500 bg-brand-50 ring-1 ring-brand-400"
                    : "border-zinc-200 hover:border-zinc-300"
                )}
              >
                <CreditCard className="mt-0.5 h-6 w-6 text-indigo-600" />
                <div>
                  <p className="font-bold text-zinc-900">Card / Online</p>
                  <p className="text-xs text-zinc-500">
                    {stripeEnabled ? "Secure card payment" : "Currently unavailable"}
                  </p>
                </div>
              </button>
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">Order Summary</h2>
          <ul className="max-h-64 space-y-3 overflow-y-auto">
            {lines.map((l) => (
              <li key={`${l.productId}-${l.variantId ?? "-"}`} className="flex items-center gap-3">
                <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                  {l.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.imageUrl} alt={l.name} className="object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-zinc-600">{l.name}</p>
                  <p className="text-xs text-zinc-400">Qty {l.quantity}</p>
                </div>
                <p className="text-sm font-semibold text-zinc-900">
                  {formatPrice(l.price * l.quantity)}
                </p>
              </li>
            ))}
          </ul>
          <Separator />
          <div>
            <Label className="mb-1 flex items-center gap-1.5">
              <Tag className="h-4 w-4 text-brand-600" /> Coupon
            </Label>
            <div className="mt-1 flex gap-2">
              <Input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Enter code"
                className="h-9 flex-1 uppercase placeholder:normal-case"
                disabled={Boolean(couponApplied)}
              />
              <Button
                variant="secondary"
                className="h-8 px-3 text-xs"
                onClick={onApplyCoupon}
                disabled={couponPending || !couponInput.trim() || Boolean(couponApplied)}
              >
                {couponPending ? <Spinner /> : "Apply"}
              </Button>
            </div>
          </div>
          <Separator />
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-600">Subtotal</span>
              <span className="font-medium text-zinc-900">{formatPrice(subtotal)}</span>
            </div>
            {discount > 0 && couponApplied && (
              <div className="flex justify-between">
                <span className="text-zinc-600">Discount ({couponApplied.code})</span>
                <span className="font-medium text-emerald-600">-{formatPrice(discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-zinc-600">Delivery</span>
              <span className="font-medium text-zinc-900">{shippingLabel}</span>
            </div>
            <Separator />
            <div className="flex justify-between text-base font-extrabold text-zinc-900">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
          </div>
          <Button className="h-12 w-full px-6 text-base" onClick={placeOrder} disabled={placing}>
            {placing ? (
              <Spinner />
            ) : (
              <span className="flex items-center gap-2">
                <Lock className="h-4 w-4" /> Place Order
              </span>
            )}
          </Button>
          <p className="text-center text-xs text-zinc-400">
            Final totals are verified server-side at order creation.
          </p>
          <Link href="/cart" className="flex items-center justify-center gap-1 text-sm text-zinc-500 hover:text-brand-600">
            <ArrowLeft className="h-4 w-4" /> Back to cart
          </Link>
        </aside>
      </div>
    </div>
  );
}

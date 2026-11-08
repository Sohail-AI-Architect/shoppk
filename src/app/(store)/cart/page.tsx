"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, ArrowLeft } from "lucide-react";
import { useCartStore, cartSubtotal } from "@/store/cart";
import { formatPrice, SHIPPING_FEE, FREE_SHIPPING_MINIMUM } from "@/lib/money";
import { useHydrated } from "@/lib/use-hydrated";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/form";

export default function CartPage() {
  const { lines, remove, setQuantity, clear } = useCartStore();
  const router = useRouter();
  const hydrated = useHydrated();

  if (!hydrated) {
    return (
      <div className="container-page py-20 text-center text-sm text-zinc-400">
        Loading cart…
      </div>
    );
  }

  const subtotal = cartSubtotal(lines);
  const shipping = subtotal >= FREE_SHIPPING_MINIMUM || subtotal === 0 ? 0 : SHIPPING_FEE;

  return (
    <div className="container-page py-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900">Shopping Cart</h1>
        {lines.length > 0 && (
          <button onClick={clear} className="text-sm text-red-600 hover:underline">
            Clear cart
          </button>
        )}
      </div>

      {lines.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-16">
          <ShoppingBag className="h-16 w-16 text-zinc-200" />
          <p className="text-lg font-medium text-zinc-600">Your cart is empty</p>
          <Button onClick={() => router.push("/products")} className="gap-2">
            <ShoppingBag className="h-4 w-4" /> Start shopping
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-3">
            {lines.map((line) => (
              <div
                key={`${line.productId}-${line.variantId ?? "base"}`}
                className="flex gap-4 rounded-xl border border-zinc-200 bg-white p-4"
              >
                <Link href={`/product/${line.slug}`} className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-lg bg-zinc-50">
                  {line.imageUrl && (
                    <Image src={line.imageUrl} alt={line.name} fill sizes="96px" className="object-cover" />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/product/${line.slug}`} className="line-clamp-2-fix font-medium text-zinc-800 hover:text-brand-600">
                    {line.name}
                  </Link>
                  {line.variantName && <p className="mt-0.5 text-xs text-zinc-400">{line.variantName}</p>}
                  <p className="mt-1 text-base font-bold text-zinc-900">{formatPrice(line.price)}</p>
                  {line.maxStock <= 5 && (
                    <p className="text-xs font-medium text-amber-600">Only {line.maxStock} left!</p>
                  )}
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex items-center rounded-lg border border-zinc-300">
                      <button
                        onClick={() => setQuantity(line.productId, line.variantId, line.quantity - 1)}
                        className="flex h-8 w-8 items-center justify-center text-zinc-500 hover:text-brand-600"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-semibold">{line.quantity}</span>
                      <button
                        onClick={() => setQuantity(line.productId, line.variantId, line.quantity + 1)}
                        disabled={line.quantity >= Math.min(line.maxStock, 10)}
                        className="flex h-8 w-8 items-center justify-center text-zinc-500 hover:text-brand-600 disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={() => remove(line.productId, line.variantId)}
                      className="flex items-center gap-1 text-xs text-zinc-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
                <div className="hidden flex-col items-end justify-center sm:flex">
                  <p className="text-sm text-zinc-400">Line total</p>
                  <p className="text-lg font-bold text-zinc-900">{formatPrice(line.price * line.quantity)}</p>
                </div>
              </div>
            ))}
          </div>

          <aside className="h-fit rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-4 text-base font-bold text-zinc-900">Order Summary</h2>
            <div className="space-y-2.5 text-sm">
              <Row label="Subtotal" value={formatPrice(subtotal)} />
              <Row label="Delivery fee" value={shipping === 0 ? "FREE" : formatPrice(shipping)} />
              <Separator />
              <div className="flex justify-between text-base font-bold text-zinc-900">
                <span>Total</span>
                <span>{formatPrice(subtotal + shipping)}</span>
              </div>
            </div>
            {subtotal < FREE_SHIPPING_MINIMUM && (
              <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
                Add {formatPrice(FREE_SHIPPING_MINIMUM - subtotal)} more for FREE delivery!
              </p>
            )}
            <Button size="lg" className="mt-4 w-full gap-2" onClick={() => router.push("/checkout")}>
              Checkout <ArrowRight className="h-4 w-4" />
            </Button>
            <Link href="/products" className="mt-3 flex items-center justify-center gap-1 text-sm text-zinc-500 hover:text-brand-600">
              <ArrowLeft className="h-4 w-4" /> Continue shopping
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-zinc-600">
      <span>{label}</span>
      <span className="font-medium text-zinc-900">{value}</span>
    </div>
  );
}

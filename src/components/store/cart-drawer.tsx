"use client";

import Image from "next/image";
import Link from "next/link";
import { X, Minus, Plus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCartStore, cartSubtotal } from "@/store/cart";
import { formatPrice } from "@/lib/money";
import { useHydrated } from "@/lib/use-hydrated";
import { Button } from "@/components/ui/button";

export function CartDrawer() {
  const { lines, isOpen, close, remove, setQuantity } = useCartStore();
  const subtotal = cartSubtotal(lines);
  const router = useRouter();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={close} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl animate-fade-up">
        <header className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900">
            <ShoppingBag className="h-5 w-5 text-brand-600" />
            Your Cart ({lines.reduce((s, l) => s + l.quantity, 0)})
          </h2>
          <button onClick={close} aria-label="Close cart" className="rounded-full p-1 text-zinc-500 hover:bg-zinc-100">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <ShoppingBag className="h-12 w-12 text-zinc-300" />
              <p className="text-sm text-zinc-500">Your cart is empty</p>
              <Button variant="outline" size="sm" onClick={close}>
                Continue shopping
              </Button>
            </div>
          ) : (
            <ul className="space-y-3">
              {lines.map((line) => (
                <li
                  key={line.productId + (line.variantId ?? "")}
                  className="flex gap-3 rounded-xl border border-zinc-100 p-3"
                >
                  <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                    {line.imageUrl && (
                      <Image src={line.imageUrl} alt={line.name} fill sizes="64px" className="object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/product/${line.slug}`}
                      onClick={close}
                      className="line-clamp-2-fix text-sm text-zinc-700 hover:text-brand-600"
                    >
                      {line.name}
                      {line.variantName && (
                        <span className="text-zinc-400"> · {line.variantName}</span>
                      )}
                    </Link>
                    <p className="text-sm font-bold text-zinc-900">{formatPrice(line.price)}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setQuantity(line.productId, line.variantId, line.quantity - 1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center text-sm font-medium">{line.quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={line.quantity >= line.maxStock}
                        onClick={() => setQuantity(line.productId, line.variantId, line.quantity + 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <button
                        onClick={() => remove(line.productId, line.variantId)}
                        className="ml-auto text-zinc-400 hover:text-red-600"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="border-t border-zinc-200 p-4">
            <div className="mb-3 flex justify-between text-sm">
              <span className="text-zinc-500">Subtotal</span>
              <span className="font-bold text-zinc-900">{formatPrice(subtotal)}</span>
            </div>
            <p className="mb-3 text-center text-xs text-zinc-400">
              Shipping and discounts are calculated at checkout
            </p>
            <Button
              className="w-full gap-2"
              onClick={() => {
                close();
                router.push("/checkout");
              }}
            >
              Checkout <ArrowRight className="h-4 w-4" />
            </Button>
          </footer>
        )}
      </aside>
    </div>
  );
}

export function CartBadge() {
  const lines = useCartStore((s) => s.lines);
  const open = useCartStore((s) => s.open);
  const hydrated = useHydrated();
  // Persisted zustand state rehydrates on the client: hide the count until
  // hydration completes so the badge can't flash 0 → N (hydration mismatch).
  const count = hydrated ? lines.reduce((s, l) => s + l.quantity, 0) : 0;
  return (
    <button
      onClick={open}
      className="relative flex flex-col items-center justify-center text-zinc-200 hover:text-white"
      aria-label={`Cart, ${count} items`}
    >
      <ShoppingBag className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -right-2.5 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
      <span className="hidden text-[11px] md:block">Cart</span>
    </button>
  );
}

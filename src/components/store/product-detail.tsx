"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Minus,
  Plus,
  ShoppingBag,
  Truck,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import { formatPrice, discountPercent, SHIPPING_FEE, FREE_SHIPPING_MINIMUM } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/form";
import { Price, Rating } from "@/components/ui/price";
import { useCartStore } from "@/store/cart";
import { toast } from "@/components/ui/dialog";
import { WishlistPageButton } from "@/components/store/wishlist-page-button";

type Variant = {
  id: string;
  name: string;
  attributes: Record<string, string>;
  price: number | null;
  comparePrice: number | null;
  stock: number;
  sku: string;
};

export type ProductDetailData = {
  id: string;
  name: string;
  slug: string;
  description: string;
  highlights: string[];
  brand: string | null;
  price: number;
  comparePrice: number | null;
  stock: number;
  soldCount: number;
  avgRating: number;
  reviewCount: number;
  wishlist: boolean;
  images: { id: string; url: string; alt: string | null }[];
  variants: Variant[];
  category: { name: string; slug: string };
};

export function ProductDetail({ product }: { product: ProductDetailData }) {
  const router = useRouter();
  const add = useCartStore((s) => s.add);
  const [mainImage, setMainImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [variantId, setVariantId] = useState<string | null>(
    product.variants.length > 0 ? product.variants[0].id : null
  );

  const variant = product.variants.find((v) => v.id === variantId) ?? null;
  const price = variant?.price ?? product.price;
  const comparePrice = variant?.comparePrice ?? product.comparePrice;
  const maxStock = variant ? variant.stock : product.stock;
  const outOfStock = maxStock <= 0;
  const discount = discountPercent(price, comparePrice);

  const attrKeys = Object.keys(product.variants[0]?.attributes ?? {});

  function addToCart(goToCheckout = false) {
    if (outOfStock) return;
    add(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        variantId: variant?.id ?? null,
        variantName: variant?.name ?? null,
        price,
        imageUrl: product.images[0]?.url ?? null,
        maxStock,
      },
      quantity
    );
    if (goToCheckout) router.push("/checkout");
    else toast(`Added ${quantity} × ${variant?.name ?? product.name} to cart`);
  }

  return (
    <div className="container-page py-6">
      <nav className="mb-4 flex items-center gap-2 text-sm text-zinc-400">
        <Link href="/" className="hover:text-brand-600">Home</Link>
        <span>/</span>
        <a href={`/category/${product.category.slug}`} className="hover:text-brand-600">
          {product.category.name}
        </a>
        <span>/</span>
        <span className="line-clamp-2-fix text-zinc-600">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Gallery */}
        <div className="flex gap-3">
          <div className="hidden w-16 flex-col gap-2 md:flex">
            {product.images.slice(0, 5).map((img, i) => (
              <button
                key={img.id}
                onClick={() => setMainImage(i)}
                className={cn(
                  "relative aspect-square w-16 overflow-hidden rounded-lg border-2 bg-zinc-50",
                  mainImage === i ? "border-brand-500" : "border-zinc-200 hover:border-zinc-300"
                )}
                aria-label={`View image ${i + 1}`}
              >
                <Image src={img.url} alt={img.alt ?? product.name} fill sizes="64px" className="object-cover" />
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50">
              {product.images[mainImage] ? (
                <Image
                  src={product.images[mainImage].url}
                  alt={product.images[mainImage].alt ?? product.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 560px"
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-zinc-300">No image</div>
              )}
              {discount > 0 && (
                <span className="absolute left-4 top-4 rounded-lg bg-brand-600 px-2.5 py-1 text-sm font-bold text-white shadow">
                  -{discount}%
                </span>
              )}
            </div>
            <div className="mt-2 flex gap-2 overflow-x-auto scrollbar-none md:hidden">
              {product.images.slice(0, 5).map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setMainImage(i)}
                  className={cn("relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg border-2", mainImage === i ? "border-brand-500" : "border-zinc-200")}
                >
                  <Image src={img.url} alt="" fill sizes="56px" className="object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Buy box */}
        <div>
          {product.brand && (
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{product.brand}</p>
          )}
          <h1 className="mt-1 text-xl font-bold text-zinc-900 md:text-2xl">{product.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {product.avgRating > 0 ?
              <div className="flex items-center gap-2">
                <Rating value={product.avgRating} size="md" />
                <a href="#reviews" className={"text-sm text-zinc-500"}>{product.reviewCount} ratings</a>
              </div>
              : <span className="text-sm text-zinc-400">No ratings yet</span>}
            <Badge tone="brand">{product.soldCount} sold</Badge>
          </div>

          <div className="mt-5 rounded-xl bg-zinc-50 p-5">
            <div className="flex items-center gap-3">
              <Price price={price} comparePrice={comparePrice} size="lg" />
            </div>
            {!outOfStock && (
              <div className="mt-2 flex items-center gap-2 text-sm">
                {maxStock <= 10 ? (
                  <span className="font-medium text-amber-600">Only {maxStock} left in stock!</span>
                ) : (
                  <span className="text-emerald-600">
                    In stock
                    {variant && (
                      <span className="ml-1 text-xs text-zinc-400">(SKU: {variant.sku})</span>
                    )}
                  </span>
                )}
              </div>
            )}

            {/* Variant selector */}
            {product.variants.length > 0 && attrKeys.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-sm font-medium text-zinc-700">
                  Select {attrKeys.join(" / ")}:
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setVariantId(v.id);
                        setQuantity(1);
                      }}
                      disabled={v.stock <= 0}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                        variantId === v.id
                          ? "border-brand-500 bg-brand-50 text-brand-700"
                          : "border-zinc-300 bg-white text-zinc-600 hover:border-brand-400",
                        v.stock <= 0 && "cursor-not-allowed line-through opacity-40"
                      )}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity + CTA */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-lg border border-zinc-300 bg-white">
                <button
                  onClick={() => setQuantity((v) => Math.max(1, v - 1))}
                  className="flex h-10 w-10 items-center justify-center text-zinc-500 hover:text-brand-600 disabled:opacity-40"
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-sm font-bold">{quantity}</span>
                <button
                  onClick={() => setQuantity((v) => Math.min(Math.min(10, maxStock), v + 1))}
                  className="flex h-10 w-10 items-center justify-center text-zinc-500 hover:text-brand-600 disabled:opacity-40"
                  disabled={quantity >= maxStock || quantity >= 10}
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <Button
                size="lg"
                className="flex-1 gap-2"
                onClick={() => addToCart(false)}
                disabled={outOfStock}
              >
                <ShoppingBag className="h-5 w-5" />
                {outOfStock ? "Out of stock" : formatPrice(price)}
              </Button>
            </div>

            <div className="mt-3 flex gap-3">
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => addToCart(true)} disabled={outOfStock}>
                Buy Now
              </Button>
              <WishlistPageButton productId={product.id} initiallyLiked={product.wishlist} className="h-12" />
            </div>

            <p className="mt-2 text-xs text-zinc-400">
              Free delivery on orders over {formatPrice(FREE_SHIPPING_MINIMUM)} · otherwise{" "}
              {formatPrice(SHIPPING_FEE)} flat
            </p>
          </div>

          {/* Trust badges */}
          <div className="mt-5 grid grid-cols-3 gap-3">
            <Trust icon={<Truck className="h-5 w-5" />} label="Nationwide Delivery" />
            <Trust icon={<ShieldCheck className="h-5 w-5" />} label="Genuine Product" />
            <Trust icon={<RotateCcw className="h-5 w-5" />} label="7-Day Returns" />
          </div>

          {/* Highlights */}
          {product.highlights.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-sm font-bold text-zinc-900">Highlights</h2>
              <ul className="space-y-1.5">
                {product.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-zinc-600">
                    <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-brand-500" />
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Description */}
          <div className="mt-6">
            <h2 className="mb-2 text-sm font-bold text-zinc-900">Description</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-600">
              {product.description}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Trust({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-lg bg-zinc-50 p-3 text-center">
      <span className="text-brand-600">{icon}</span>
      <span className="text-[11px] font-medium text-zinc-600">{label}</span>
    </div>
  );
}

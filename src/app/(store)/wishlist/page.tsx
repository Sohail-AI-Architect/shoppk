import Link from "next/link";
import Image from "next/image";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatPrice, discountPercent } from "@/lib/money";
import { WishlistPageButton } from "@/components/store/wishlist-page-button";
import { buttonVariants } from "@/components/ui/button";
import { Heart, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = { title: "My Wishlist", robots: { index: false, follow: false } };

export default async function WishlistPage() {
  const user = await requireUser("/wishlist");
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: user.id },
    include: {
      items: {
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: true },
          },
        },
      },
    },
  });

  const items = (wishlist?.items ?? []).filter(
    (i) => i.product.status === "ACTIVE"
  );

  return (
    <div className="container-page py-6">
      <h1 className="mb-1 flex items-center gap-2 text-2xl font-bold text-zinc-900">
        <Heart className="h-6 w-6 text-brand-600" />
        My Wishlist
      </h1>
      <p className="mb-6 text-sm text-zinc-500">{items.length} saved item(s)</p>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-16">
          <Heart className="h-16 w-16 text-zinc-200" />
          <p className="text-lg font-medium text-zinc-600">Your wishlist is empty</p>
          <p className="text-sm text-zinc-400">Tap the heart on any product to save it here.</p>
          <Link href="/products" className={buttonVariants()} >
            Browse products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map(({ product }) => (
            <div key={product.id} className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white">
              <Link href={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-zinc-50">
                {product.images[0] && (
                  <Image src={product.images[0].url} alt={product.images[0].alt ?? product.name} fill sizes="240px" className="object-cover transition-transform group-hover:scale-105" />
                )}
              </Link>
              <div className="flex flex-col gap-1 p-3">
                <Link href={`/product/${product.slug}`} className="line-clamp-2-fix text-sm text-zinc-700 hover:text-brand-600">
                  {product.name}
                </Link>
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-bold text-zinc-900">{formatPrice(product.price)}</span>
                  {product.comparePrice && product.comparePrice > product.price && (
                    <>
                      <span className="text-xs text-zinc-400 line-through">{formatPrice(product.comparePrice)}</span>
                      <span className="text-xs font-semibold text-emerald-600">-{discountPercent(product.price, product.comparePrice)}%</span>
                    </>
                  )}
                </div>
                <div className="mt-2 flex gap-2">
                  <WishlistPageButton productId={product.id} initiallyLiked={true} className="h-9 flex-1 justify-center" />
                </div>
                {product.stock <= 0 ? (
                  <span className="text-xs font-semibold text-red-500">Out of stock</span>
                ) : product.stock <= 5 ? (
                  <span className="text-xs font-semibold text-amber-600">Only {product.stock} left!</span>
                ) : null}
              </div>
              <Link
                href={`/product/${product.slug}`}
                className="absolute inset-x-0 top-3 mx-auto flex w-fit items-center gap-1 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-bold text-white opacity-0 shadow transition-opacity hover:opacity-100 group-hover:opacity-100"
              >
                Buy now <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

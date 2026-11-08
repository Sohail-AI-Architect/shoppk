import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatPrice, discountPercent } from "@/lib/money";
import { Rating } from "@/components/ui/price";
import { WishlistIconButton } from "@/components/store/wishlist-button";

export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice: number | null;
  avgRating: number;
  reviewCount: number;
  soldCount: number;
  images: { url: string; alt: string | null }[];
  brand: string | null;
  wishlist?: boolean;
};

export function ProductCard({
  product,
  className,
}: {
  product: ProductCardData;
  className?: string;
}) {
  const image = product.images[0]?.url ?? null;
  const discount = discountPercent(product.price, product.comparePrice);

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-all hover:border-zinc-300 hover:shadow-lg hover:shadow-zinc-200/60",
        className
      )}
    >
      <Link href={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-zinc-50">
        {image ? (
          <Image
            src={image}
            alt={product.images[0]?.alt ?? product.name}
            fill
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 20vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-300">
            <span className="text-xs">No image</span>
          </div>
        )}
        {discount > 0 && (
          <span className="absolute left-2 top-2 rounded-md bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold text-white shadow">
            -{discount}%
          </span>
        )}
      </Link>

      <WishlistIconButton productId={product.id} initiallyLiked={product.wishlist ?? false} />

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {product.brand && (
          <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            {product.brand}
          </span>
        )}
        <Link
          href={`/product/${product.slug}`}
          className="line-clamp-2-fix text-sm text-zinc-700 hover:text-brand-600"
          title={product.name}
        >
          {product.name}
        </Link>
        <PriceRow price={product.price} comparePrice={product.comparePrice} />
        {product.avgRating > 0 && (
          <div className="flex items-center justify-between">
            <Rating value={product.avgRating} count={product.reviewCount} />
            <span className="text-[11px] text-zinc-400">{product.soldCount} sold</span>
          </div>
        )}
      </div>
    </div>
  );
}

function PriceRow({ price, comparePrice }: { price: number; comparePrice: number | null }) {
  return (
    <div className="mt-auto flex items-baseline gap-2">
      <span className="text-base font-bold text-zinc-900">{formatPrice(price)}</span>
      {comparePrice && comparePrice > price && (
        <span className="text-xs text-zinc-400 line-through">{formatPrice(comparePrice)}</span>
      )}
    </div>
  );
}

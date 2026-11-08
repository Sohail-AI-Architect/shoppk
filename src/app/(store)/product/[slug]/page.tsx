import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getProductBySlug, getRelatedProducts } from "@/server/queries/products";
import { toNumber } from "@/lib/money";
import { ProductCard } from "@/components/store/product-card";
import { ProductDetail, type ProductDetailData } from "@/components/store/product-detail";
import { ReviewForm } from "@/components/store/review-form";
import { Rating } from "@/components/ui/price";
import { Badge, Separator } from "@/components/ui/form";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    select: { name: true, description: true, images: { take: 1, orderBy: { sortOrder: "asc" } } },
  });
  const image = product?.images[0]?.url;
  return {
    title: product?.name ?? "Product",
    description: product?.description?.slice(0, 160),
    alternates: { canonical: `/product/${slug}` },
    openGraph: {
      title: product?.name ? `${product.name} | ShopPK` : "Product",
      description: product?.description?.slice(0, 160),
      images: image ? [{ url: image }] : undefined,
      type: "website",
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const user = await getSessionUser();
  let wishlist = false;
  if (user) {
    const item = await prisma.wishlistItem.findFirst({
      where: { product: { id: product.id }, wishlist: { userId: user.id } },
    });
    wishlist = Boolean(item);
  }

  const related = await getRelatedProducts(product.categoryId, product.id);

  const detail: ProductDetailData = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    highlights: product.highlights,
    brand: product.brand,
    price: product.price,
    comparePrice: product.comparePrice,
    stock: product.stock,
    soldCount: product.soldCount,
    avgRating: product.avgRating,
    reviewCount: product.reviewCount,
    wishlist,
    images: product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
    variants: product.variants,
    category: { name: product.category.name, slug: product.category.slug },
  };

  return (
    <div className="pb-8">
      <ProductJsonLd product={product} />
      <ProductDetail product={detail} />

      <section id="reviews" className="container-page mt-6 max-w-7xl">
        <div className="rounded-2xl bg-white p-5 md:p-7 shadow-sm lg:ml-auto lg:w-5/6 mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">Customer Reviews</h2>
            <Suspense fallback={null}>
              <ReviewForm productId={product.id} productSlug={product.slug} />
            </Suspense>
          </div>

          <div className="mt-4 flex items-center gap-4 rounded-xl bg-zinc-50 p-4">
            <div className="text-center">
              <p className="text-4xl font-extrabold text-zinc-900">{product.avgRating.toFixed(1)}</p>
              <Rating value={product.avgRating} size="md" />
              <p className="mt-1 text-xs text-zinc-500">{product.reviewCount} ratings</p>
            </div>
            <Separator className="h-16 w-px self-center bg-zinc-200" />
            <div className="flex-1 space-y-1">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = product.reviews.filter((r) => r.rating === star).length;
                const pct = product.reviews.length > 0 ? (count / product.reviews.length) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="w-8">{star} ★</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <ul className="mt-6 space-y-5">
            {product.reviews.length === 0 && (
              <li className="py-8 text-center text-sm text-zinc-400">
                No reviews yet — be the first to review this product!
              </li>
            )}
            {product.reviews.map((review) => (
              <li key={review.id} className="border-b border-zinc-100 pb-5 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700">
                    {(review.user.name ?? "A").charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-zinc-800">
                      {review.user.name ?? "Anonymous"}
                    </p>
                    <div className="flex items-center gap-2">
                      <Rating value={review.rating} />
                      {review.isVerifiedPurchase && (
                        <Badge tone="success">Verified Purchase</Badge>
                      )}
                    </div>
                  </div>
                  <span className="ml-auto text-xs text-zinc-400">
                    {new Date(review.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </div>
                {review.title && <p className="mt-2 text-sm font-bold text-zinc-800">{review.title}</p>}
                <p className="mt-1 text-sm text-zinc-600 whitespace-pre-wrap">{review.comment}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {related.length > 0 && (
        <section className="container-page mt-12">
          <h2 className="mb-4 text-lg font-bold text-zinc-900">You may also like</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={{ ...p, wishlist: false }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Product structured data (schema.org) for rich search results. */
function ProductJsonLd({ product }: { product: NonNullable<Awaited<ReturnType<typeof getProductBySlug>>> }) {
  const json = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description.slice(0, 500),
    sku: product.slug,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    image: product.images.map((i) => i.url),
    offers: {
      "@type": "Offer",
      priceCurrency: "PKR",
      price: toNumber(product.price).toFixed(2),
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
    ...(product.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.avgRating,
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };
  return (
    <script
      type="application/ld+json"
      // Structured data we construct ourselves from trusted DB fields.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, "\\u003c") }}
    />
  );
}

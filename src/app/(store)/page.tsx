import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getActiveCategories, getFeaturedProducts, getNewArrivals } from "@/server/queries/products";
import { ProductCard } from "@/components/store/product-card";
import { HeroBanner, FlashCountdown } from "@/components/store/hero-banner";

export const dynamic = "force-dynamic";

/**
 * "Flash sale" deadline: the next midnight in Pakistan Standard Time
 * (UTC+5). Computed per render with no server-local time dependence — every
 * visitor in the same ending day sees the same countdown, and it can never
 * get stuck counting down to a stale boot-time target.
 */
function nextPkstMidnight(now: Date): number {
  const PKT_MS = 5 * 60 * 60 * 1000;
  const pkNow = new Date(now.getTime() + PKT_MS);
  const dayEnd = Date.UTC(
    pkNow.getUTCFullYear(),
    pkNow.getUTCMonth(),
    pkNow.getUTCDate() + 1,
    0, 0, 0
  );
  return dayEnd - PKT_MS;
}

export default async function HomePage() {
  const flashEnds = nextPkstMidnight(new Date());
  const [categories, featured, newArrivals] = await Promise.all([
    getActiveCategories(),
    getFeaturedProducts(12),
    getNewArrivals(12),
  ]);

  return (
    <div>
      <HeroBanner />

      {/* Categories */}
      <section className="container-page mt-10">
        <h2 className="mb-4 text-lg font-bold text-zinc-900">Shop by Category</h2>
        {categories.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-400">
            No categories yet — run the seed script to populate the store.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
            {categories.slice(0, 12).map((c) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                className="group flex flex-col items-center gap-2 rounded-xl border border-zinc-200 bg-white p-4 text-center transition-all hover:border-brand-300 hover:shadow-md"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-xl text-brand-600 transition-transform group-hover:scale-110">
                  {c.icon ?? "🛍️"}
                </span>
                <span className="text-xs font-medium text-zinc-700 group-hover:text-brand-600">
                  {c.name}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Flash sale */}
      {flashEnds > 0 && (
        <section className="mt-12 bg-gradient-to-r from-brand-600 to-brand-400 py-6">
          <div className="container-page">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-white">
                Flash Sale
              </h2>
              <FlashCountdown endsAt={flashEnds} />
              <Link
                href="/products?sort=price-asc"
                className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-brand-600"
              >
                See all deals
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
              {featured.slice(0, 6).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured */}
      <section className="container-page mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900">Featured Products</h2>
          <Link href="/products" className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:gap-2 transition-all">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {featured.length === 0 ? (
          <EmptyHint />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* New arrivals */}
      <section className="container-page mt-12 pb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-900">New Arrivals</h2>
          <Link href="/products?sort=newest" className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:gap-2 transition-all">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {newArrivals.length === 0 ? (
          <EmptyHint />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            {newArrivals.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function EmptyHint() {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center">
      <p className="text-sm text-zinc-400">No products yet — run the seed script to populate the store.</p>
    </div>
  );
}

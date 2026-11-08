import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { listProducts, getProductFilters } from "@/server/queries/products";
import { productQuerySchema } from "@/lib/validators";
import { ProductCard } from "@/components/store/product-card";
import { FiltersBar, DesktopSort } from "@/components/store/filters-panel";
import { Pagination } from "@/components/store/pagination";

async function getWishlistIds() {
  const user = await getSessionUser();
  if (!user) return [] as string[];
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: user.id },
    include: { items: { select: { productId: true } } },
  });
  return wishlist?.items.map((i) => i.productId) ?? [];
}

export async function ProductListing({
  searchParams,
  basePath,
  fixedCategorySlug,
  title,
}: {
  searchParams: Record<string, string | string[] | undefined>;
  basePath: string;
  fixedCategorySlug?: string;
  title?: string;
}) {
  const raw: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(searchParams)) {
    if (value !== undefined) raw[key] = value;
  }
  if (fixedCategorySlug) raw.category = fixedCategorySlug;

  const parsed = productQuerySchema.safeParse(raw);
  const query = parsed.success ? parsed.data : productQuerySchema.parse({});

  const [result, filters, wishlistIds] = await Promise.all([
    listProducts(query),
    getProductFilters(query.category ?? fixedCategorySlug),
    getWishlistIds(),
  ]);

  return (
    <div className="container-page py-6">
      <div className="flex gap-6">
        <FiltersBar
          brands={filters.brands}
          priceRange={{ minPrice: filters.minPrice, maxPrice: filters.maxPrice }}
          basePath={basePath}
        />

        <div className="min-w-0 flex-1">
          <div className="mb-4 hidden items-center justify-between lg:flex">
            <div>
              <h1 className="text-xl font-bold text-zinc-900">
                {title ?? (query.q ? `Results for “${query.q}”` : "All Products")}
              </h1>
              <p className="text-sm text-zinc-500">
                {result.total.toLocaleString()} item{result.total === 1 ? "" : "s"} found
              </p>
            </div>
            <Suspense fallback={null}>
              <DesktopSort basePath={basePath} />
            </Suspense>
          </div>

          {result.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-16 text-center">
              <p className="text-sm text-zinc-500">No products match your search.</p>
              <Link href="/products" className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline">
                Clear filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {result.items.map((p) => (
                <ProductCard key={p.id} product={{ ...p, wishlist: wishlistIds.includes(p.id) }} />
              ))}
            </div>
          )}

          <Suspense fallback={null}>
            <Pagination page={result.page} totalPages={result.totalPages} basePath={basePath} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

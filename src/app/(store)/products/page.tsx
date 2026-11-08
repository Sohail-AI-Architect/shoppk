import type { Metadata } from "next";
import { ProductListing } from "@/components/store/product-listing";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const title = q ? `Search: “${q}”` : "All Products";
  return {
    title,
    // Filtered/search result URLs have no canonical value of their own.
    alternates: { canonical: "/products" },
  };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return <ProductListing searchParams={params} basePath="/products" />;
}

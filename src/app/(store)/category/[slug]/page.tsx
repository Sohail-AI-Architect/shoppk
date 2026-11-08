import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProductListing } from "@/components/store/product-listing";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await prisma.category.findUnique({
    where: { slug },
    select: { name: true, description: true },
  });
  const name = category?.name ?? "Category";
  const description =
    category?.description?.slice(0, 155) ||
    (category ? `Shop ${name} online in Pakistan with cash on delivery on ShopPK.` : undefined);
  return {
    title: name,
    description,
    alternates: { canonical: `/category/${slug}` },
    openGraph: { title: `${name} | ShopPK`, description },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const category = await prisma.category.findUnique({
    where: { slug, isActive: true },
    select: { name: true },
  });
  if (!category) notFound();

  const sp = await searchParams;
  return (
    <ProductListing
      searchParams={sp}
      basePath={`/category/${slug}`}
      fixedCategorySlug={slug}
      title={category.name}
    />
  );
}

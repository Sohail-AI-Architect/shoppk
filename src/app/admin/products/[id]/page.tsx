import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { getAdminProductById } from "@/server/queries/admin";
import { getActiveCategories } from "@/server/queries/products";
import { ProductForm, type ProductFormValues } from "@/components/admin/product-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit product" };

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin("/admin/products");
  const { id } = await params;
  const [product, categories] = await Promise.all([
    getAdminProductById(id),
    getActiveCategories(),
  ]);
  if (!product) notFound();

  const initial: ProductFormValues = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    highlights: product.highlights,
    brand: product.brand ?? "",
    categoryId: product.categoryId,
    price: String(product.price ?? ""),
    comparePrice: product.comparePrice != null ? String(product.comparePrice) : "",
    stock: String(product.stock ?? 0),
    status: product.status,
    isFeatured: product.isFeatured,
    images: product.images.map((i) => i.url),
    variants: product.variants.map((v) => {
      const attrs = (v.attributes ?? {}) as Record<string, string>;
      return {
        name: v.name,
        color: attrs.color ?? "",
        size: attrs.size ?? "",
        sku: v.sku,
        price: v.price != null ? String(v.price) : "",
        comparePrice: v.comparePrice != null ? String(v.comparePrice) : "",
        stock: String(v.stock ?? 0),
        isActive: v.isActive,
      };
    }),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900">Edit product</h1>
        <a href={`/product/${product.slug}`} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand-600 hover:underline">
          View in store
        </a>
      </div>
      <ProductForm categories={categories} initial={initial} />
    </div>
  );
}

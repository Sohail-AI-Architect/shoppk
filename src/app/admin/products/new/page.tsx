import { requireAdmin } from "@/lib/session";
import { getActiveCategories } from "@/server/queries/products";
import { ProductForm, type ProductFormValues } from "@/components/admin/product-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "New product" };

export default async function AdminNewProductPage() {
  await requireAdmin("/admin/products/new");
  const categories = await getActiveCategories();

  const initial: ProductFormValues = {
    name: "",
    slug: "",
    description: "",
    highlights: [],
    brand: "",
    categoryId: "",
    price: "",
    comparePrice: "",
    stock: "10",
    status: "DRAFT",
    isFeatured: false,
    images: [],
    variants: [],
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-zinc-900">New product</h1>
      <ProductForm categories={categories} initial={initial} />
    </div>
  );
}

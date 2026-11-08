import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { getAdminProducts } from "@/server/queries/admin";
import { getActiveCategories } from "@/server/queries/products";
import { formatPrice } from "@/lib/money";
import { Input, Select, Badge, Button } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { ProductRowActions } from "@/components/admin/product-row-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Products" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/products");
  const params = await searchParams;

  const page = Number(params.page ?? 1) || 1;
  const q = typeof params.q === "string" && params.q.trim() !== "" ? params.q.trim() : undefined;
  const status = typeof params.status === "string" && ["DRAFT", "ACTIVE", "ARCHIVED"].includes(params.status)
    ? (params.status as "DRAFT" | "ACTIVE" | "ARCHIVED")
    : undefined;
  const categoryId = typeof params.categoryId === "string" && params.categoryId !== "" ? params.categoryId : undefined;

  const [result, categories] = await Promise.all([
    getAdminProducts({ q, status, categoryId, page, perPage: 20 }),
    getActiveCategories(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Products</h1>
          <p className="mt-1 text-sm text-zinc-500">{result.total} product(s) total.</p>
        </div>
        <Link href="/admin/products/new" className={buttonVariants({ variant: "default" })}>
          <Plus className="h-4 w-4" /> New product
        </Link>
      </div>

      {/* Filters */}
      <form className="flex flex-wrap gap-3 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input name="q" placeholder="Search name, brand or slug" defaultValue={q ?? ""} className="pl-9" />
        </div>
        <Select name="status" defaultValue={status ?? ""} className="w-40">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </Select>
        <Select name="categoryId" defaultValue={categoryId ?? ""} className="w-48">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {result.items.map((p) => (
              <tr key={p.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {p.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0].url} alt="" className="h-10 w-10 rounded-lg object-cover" />
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-zinc-100" />
                    )}
                    <div>
                      <p className="max-w-[280px] truncate font-medium text-zinc-800">{p.name}</p>
                      <p className="text-xs text-zinc-400">{p.brand ?? "No brand"} · {p.soldCount} sold</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-zinc-600">{p.category.name}</td>
                <td className="px-4 py-3 font-semibold text-zinc-900">{formatPrice(p.price)}</td>
                <td className="px-4 py-3">
                  <Badge tone={p.stock > 10 ? "success" : p.stock > 0 ? "warning" : "danger"}>{p.stock}</Badge>
                  {p.variants.length > 0 && <span className="ml-2 text-xs text-zinc-400">+{p.variants.length} var.</span>}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={p.status === "ACTIVE" ? "success" : p.status === "DRAFT" ? "warning" : "default"}>{p.status}</Badge>
                </td>
                <td className="px-4 py-3">
                  <ProductRowActions id={p.id} status={p.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {result.items.length === 0 && (
          <p className="py-12 text-center text-sm text-zinc-400">No products match these filters.</p>
        )}
      </div>

      {result.totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 text-sm">
          {Array.from({ length: result.totalPages }, (_, i) => i + 1).map((n) => {
            const sp = new URLSearchParams();
            if (q) sp.set("q", q);
            if (status) sp.set("status", status);
            if (categoryId) sp.set("categoryId", categoryId);
            sp.set("page", String(n));
            return (
              <Link
                key={n}
                href={`/admin/products?${sp.toString()}`}
                className={`rounded-md px-3 py-1.5 ${n === page ? "bg-brand-600 text-white" : "bg-white text-zinc-700 hover:bg-zinc-100"}`}
              >
                {n}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

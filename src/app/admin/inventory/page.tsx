import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { InventoryAdjustForm } from "@/components/admin/inventory-adjust-form";
import { Badge } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inventory" };

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/inventory");
  const params = await searchParams;
  const q = typeof params.q === "string" && params.q.trim() !== "" ? params.q.trim() : undefined;

  const where: Prisma.ProductWhereInput = { status: { not: "ARCHIVED" } };
  if (q) {
    where.OR = [{ name: { contains: q, mode: "insensitive" } }, { brand: { contains: q, mode: "insensitive" } }];
  }

  const [products, logs] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ stock: "asc" }, { name: "asc" }],
      take: 50,
      include: { variants: { select: { id: true, name: true, stock: true, isActive: true } } },
    }),
    prisma.inventory.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { product: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Inventory</h1>
        <p className="mt-1 text-sm text-zinc-500">Adjust stock levels; every change is logged.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 p-3">
              <form action="/admin/inventory" className="flex gap-2">
                <input name="q" defaultValue={q ?? ""} placeholder="Search products..." className="h-9 flex-1 rounded-lg border border-zinc-300 px-3 text-sm" />
                <button className="rounded-lg bg-zinc-100 px-3 text-sm font-medium hover:bg-zinc-200">Search</button>
              </form>
            </div>
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Current</th>
                  <th className="px-4 py-3">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <Link href={`/admin/products/${p.id}`} className="font-medium text-zinc-800 hover:text-brand-600">
                        {p.name}
                      </Link>
                      {p.variants.length > 0 && (
                        <p className="text-xs text-zinc-400">{p.variants.length} variant(s)</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.stock > 10 ? "success" : p.stock > 0 ? "warning" : "danger"}>{p.stock}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <InventoryAdjustForm productId={p.id} currentStock={p.stock} />
                      {p.variants.map((v) => (
                        <div key={v.id} className="mt-2 flex items-center gap-2">
                          <span className="w-40 truncate text-xs text-zinc-500">{v.name}</span>
                          <InventoryAdjustForm productId={p.id} variantId={v.id} currentStock={v.stock} />
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {products.length === 0 && <p className="py-10 text-center text-sm text-zinc-400">No products found.</p>}
          </div>
        </div>

        <aside className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-3 font-bold text-zinc-900">Recent movements</h2>
          <ul className="space-y-3 text-xs">
            {logs.map((l) => (
              <li key={l.id} className="border-b border-zinc-100 pb-2 last:border-0">
                <p className="font-semibold text-zinc-700">{l.product.name}</p>
                <p className="text-zinc-400">
                  <span className={l.delta > 0 ? "font-bold text-emerald-600" : "font-bold text-red-600"}>
                    {l.delta > 0 ? `+${l.delta}` : l.delta}
                  </span>{" "}
                  · {l.reason}
                  {l.note && <span> · {l.note}</span>}
                </p>
              </li>
            ))}
          </ul>
          {logs.length === 0 && <p className="text-xs text-zinc-400">No movements yet.</p>}
        </aside>
      </div>
    </div>
  );
}

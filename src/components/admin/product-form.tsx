"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Trash2, Save } from "lucide-react";
import {
  Input,
  Textarea,
  Select,
  Label,
  FieldError,
  Button,
  Badge,
} from "@/components/ui/form";
import { ImageUploader } from "@/components/admin/image-uploader";
import { useToast } from "@/components/ui/dialog";
import { createProduct, updateProduct } from "@/server/actions/admin-products";

type VariantRow = {
  name: string;
  color: string;
  size: string;
  sku: string;
  price: string;
  comparePrice: string;
  stock: string;
  isActive: boolean;
};

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  highlights: string[];
  brand: string;
  categoryId: string;
  price: string;
  comparePrice: string;
  stock: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  images: string[];
  variants: VariantRow[];
};

const emptyVariant: VariantRow = {
  name: "",
  color: "",
  size: "",
  sku: "",
  price: "",
  comparePrice: "",
  stock: "0",
  isActive: true,
};

export function ProductForm({ categories, initial }: { categories: { id: string; name: string }[]; initial: ProductFormValues }) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProductFormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [topError, setTopError] = useState<string | null>(null);

  function set<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function setVariant(index: number, patch: Partial<VariantRow>) {
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setTopError(null);

    const payload = {
      name: form.name,
      slug: form.slug,
      description: form.description,
      highlights: form.highlights.filter((h) => h.trim()),
      brand: form.brand,
      categoryId: form.categoryId,
      price: form.price,
      comparePrice: form.comparePrice,
      stock: form.stock,
      status: form.status,
      isFeatured: form.isFeatured,
      images: form.images,
      variants: form.variants.map((v) => ({
        name: v.name,
        attributes: { ...(v.color ? { color: v.color } : {}), ...(v.size ? { size: v.size } : {}) },
        sku: v.sku,
        price: v.price,
        comparePrice: v.comparePrice,
        stock: v.stock,
        isActive: v.isActive,
      })),
    };

    const result = initial.id
      ? await updateProduct(initial.id, payload)
      : await createProduct(payload);

    if (result.error) {
      setTopError(result.error);
      if (result.fieldErrors) setErrors(result.fieldErrors);
      toast(result.error, "error");
      setSaving(false);
      return;
    }

    toast(initial.id ? "Product updated" : "Product created");
    router.push("/admin/products");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {/* Basic info */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
          <h2 className="font-bold text-zinc-900">Basic information</h2>
          <div>
            <Label>Product name *</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} required />
            <FieldError message={errors.name} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Slug</Label>
              <Input placeholder="auto-generated from name" value={form.slug} onChange={(e) => set("slug", e.target.value)} />
              <FieldError message={errors.slug} />
            </div>
            <div>
              <Label>Brand</Label>
              <Input value={form.brand} onChange={(e) => set("brand", e.target.value)} />
              <FieldError message={errors.brand} />
            </div>
          </div>
          <div>
            <Label>Description *</Label>
            <Textarea rows={6} value={form.description} onChange={(e) => set("description", e.target.value)} required />
            <FieldError message={errors.description} />
          </div>
          <div>
            <Label>Highlights</Label>
            <div className="space-y-2">
              {form.highlights.map((h, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    value={h}
                    placeholder="e.g. 1 year warranty"
                    onChange={(e) => {
                      const next = [...form.highlights];
                      next[i] = e.target.value;
                      set("highlights", next);
                    }}
                  />
                  <Button type="button" variant="ghost" size="icon" onClick={() => set("highlights", form.highlights.filter((_, j) => j !== i))} aria-label="Remove highlight">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => set("highlights", [...form.highlights, ""])} disabled={form.highlights.length >= 15}>
                <Plus className="h-4 w-4" /> Add highlight
              </Button>
            </div>
          </div>
        </section>

        {/* Images */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-4 font-bold text-zinc-900">Images</h2>
          <ImageUploader urls={form.images} onChange={(urls) => set("images", urls)} />
        </section>

        {/* Variants */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-zinc-900">Variants</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => set("variants", [...form.variants, { ...emptyVariant, name: `Variant ${form.variants.length + 1}` }])} disabled={form.variants.length >= 50}>
              <Plus className="h-4 w-4" /> Add variant
            </Button>
          </div>
          {form.variants.length === 0 ? (
            <p className="text-xs text-zinc-400">
              No variants - the product is sold as a single item using the main price above.
            </p>
          ) : (
            <div className="space-y-3">
              {form.variants.map((v, i) => (
                <div key={i} className="rounded-lg border border-zinc-200 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold text-zinc-700">Variant #{i + 1}</p>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-xs text-zinc-500">
                        <input
                          type="checkbox"
                          checked={v.isActive}
                          onChange={(e) => setVariant(i, { isActive: e.target.checked })}
                        />
                        Active
                      </label>
                      <Button type="button" variant="ghost" size="icon" onClick={() => set("variants", form.variants.filter((_, j) => j !== i))} aria-label="Delete variant">
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <Label>Name *</Label>
                      <Input value={v.name} onChange={(e) => setVariant(i, { name: e.target.value })} placeholder="Red / Large" />
                    </div>
                    <div>
                      <Label>Color</Label>
                      <Input value={v.color} onChange={(e) => setVariant(i, { color: e.target.value })} />
                    </div>
                    <div>
                      <Label>Size</Label>
                      <Input value={v.size} onChange={(e) => setVariant(i, { size: e.target.value })} />
                    </div>
                    <div>
                      <Label>SKU</Label>
                      <Input value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value.toUpperCase() })} placeholder="auto-generated" />
                    </div>
                    <div>
                      <Label>Price override</Label>
                      <Input type="number" min="0" step="0.01" value={v.price} onChange={(e) => setVariant(i, { price: e.target.value })} placeholder="uses product price" />
                    </div>
                    <div>
                      <Label>Stock *</Label>
                      <Input type="number" min="0" value={v.stock} onChange={(e) => setVariant(i, { stock: e.target.value })} required />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Sidebar column: pricing + status */}
      <div className="space-y-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
          <h2 className="font-bold text-zinc-900">Pricing &amp; stock</h2>
          <div className="grid gap-4">
            <div>
              <Label>Category *</Label>
              <Select value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)} required>
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
              <FieldError message={errors.categoryId} />
            </div>
            <div>
              <Label>Price (Rs) *</Label>
              <Input type="number" min="1" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} required />
              <FieldError message={errors.price} />
            </div>
            <div>
              <Label>Compare price (Rs)</Label>
              <Input type="number" min="0" step="0.01" value={form.comparePrice} onChange={(e) => set("comparePrice", e.target.value)} placeholder="MRP for strike-through" />
              <FieldError message={errors.comparePrice} />
            </div>
            <div>
              <Label>Stock *</Label>
              <Input type="number" min="0" value={form.stock} onChange={(e) => set("stock", e.target.value)} required />
              <FieldError message={errors.stock} />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
          <h2 className="font-bold text-zinc-900">Status</h2>
          <div>
            <Label>Product status</Label>
            <Select value={form.status} onChange={(e) => set("status", e.target.value as ProductFormValues["status"])}>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active (visible in store)</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} />
            Featured on homepage
          </label>
        </section>

        {topError && <Badge tone="danger" className="block px-3 py-2">{topError}</Badge>}

        <div className="flex gap-3">
          <Button type="submit" className="flex-1" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : initial.id ? "Save changes" : "Create product"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.push("/admin/products")} disabled={saving}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

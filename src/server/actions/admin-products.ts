"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { productInputSchema, fieldErrors } from "@/lib/validators";
import { skuify, slugify } from "@/lib/utils";
import { money } from "@/server/pricing";

export type AdminProductState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function createProduct(input: unknown): Promise<AdminProductState> {
  const admin = await requireAdmin("/admin/products");
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid product", fieldErrors: fieldErrors(parsed.error) };
  const data = parsed.data;

  const slug = slugify(data.slug || data.name);

  const existing = await prisma.product.findUnique({ where: { slug } });
  if (existing) return { error: "A product with this slug already exists" };

  try {
    await prisma.product.create({
      data: {
        name: data.name,
        slug,
        description: data.description,
        highlights: data.highlights,
        brand: data.brand || null,
        categoryId: data.categoryId,
        price: money(data.price),
        comparePrice: data.comparePrice ? money(data.comparePrice) : null,
        stock: data.stock,
        status: data.status,
        isFeatured: data.isFeatured,
        images: {
          create: data.images.map((url, index) => ({ url, sortOrder: index })),
        },
        variants: {
          create: data.variants.map((v) => ({
            name: v.name,
            attributes: v.attributes,
            sku: v.sku || skuify(v.name),
            price: v.price ? money(v.price) : null,
            comparePrice: v.comparePrice ? money(v.comparePrice) : null,
            stock: v.stock,
            isActive: v.isActive,
          })),
        },
        inventoryLogs:
          data.stock > 0
            ? {
                create: {
                  delta: data.stock,
                  reason: "restock",
                  note: "Created with initial stock",
                },
              }
            : undefined,
      },
    });

    // Store the admin who created it in inventory logs (personal context only)
    void admin.id;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create product";
    if (msg.includes("Unique constraint")) return { error: "A variant SKU already exists" };
    return { error: "Failed to create product" };
  }

  revalidatePath("/admin/products");
  revalidatePath("/");
  return { ok: true };
}

export async function updateProduct(id: string, input: unknown): Promise<AdminProductState> {
  await requireAdmin("/admin/products");
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid product", fieldErrors: fieldErrors(parsed.error) };
  const data = parsed.data;

  const existing = await prisma.product.findUnique({
    where: { id },
    include: { variants: true },
  });
  if (!existing) return { error: "Product not found" };

  const slug = slugify(data.slug || data.name);
  if (slug !== existing.slug) {
    const clash = await prisma.product.findUnique({ where: { slug } });
    if (clash) return { error: "A product with this slug already exists" };
  }

  const stockDelta = data.stock - existing.stock;

  try {
    await prisma.product.update({
      where: { id },
      data: {
        name: data.name,
        slug,
        description: data.description,
        highlights: data.highlights,
        brand: data.brand || null,
        categoryId: data.categoryId,
        price: money(data.price),
        comparePrice: data.comparePrice ? money(data.comparePrice) : null,
        stock: data.stock,
        status: data.status,
        isFeatured: data.isFeatured,
        images: {
          deleteMany: {},
          create: data.images.map((url, index) => ({ url, sortOrder: index })),
        },
        variants: {
          deleteMany: {},
          create: data.variants.map((v) => ({
            name: v.name,
            attributes: v.attributes,
            sku: v.sku || skuify(v.name),
            price: v.price ? money(v.price) : null,
            comparePrice: v.comparePrice ? money(v.comparePrice) : null,
            stock: v.stock,
            isActive: v.isActive,
          })),
        },
        inventoryLogs:
          stockDelta !== 0
            ? {
                create: {
                  delta: stockDelta,
                  reason: "adjustment",
                  note: stockDelta > 0 ? "Stock increased by admin" : "Stock reduced by admin",
                },
              }
            : undefined,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update product";
    if (msg.includes("Unique")) return { error: "A variant SKU already exists" };
    return { error: "Failed to update product" };
  }

  revalidatePath("/admin/products");
  revalidatePath("/");
  return { ok: true };
}

export async function archiveProduct(id: string): Promise<AdminProductState> {
  await requireAdmin("/admin/products");
  await prisma.product.update({ where: { id }, data: { status: "ARCHIVED" } });
  revalidatePath("/admin/products");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteProduct(id: string): Promise<AdminProductState> {
  await requireAdmin("/admin/products");

  const hasOrders = await prisma.orderItem.count({ where: { productId: id } });
  if (hasOrders > 0) {
    // Referential integrity: keep history intact, archive instead
    await prisma.product.update({ where: { id }, data: { status: "ARCHIVED" } });
    revalidatePath("/admin/products");
    return { ok: true };
  }

  await prisma.product.delete({ where: { id } });
  revalidatePath("/admin/products");
  revalidatePath("/");
  return { ok: true };
}

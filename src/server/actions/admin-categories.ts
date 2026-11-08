"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { categoryInputSchema, fieldErrors } from "@/lib/validators";
import { slugify } from "@/lib/utils";

export type AdminCategoryState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function createCategory(input: unknown): Promise<AdminCategoryState> {
  await requireAdmin("/admin/categories");
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid category", fieldErrors: fieldErrors(parsed.error) };

  const slug = slugify(parsed.data.slug || parsed.data.name);
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) return { error: "A category with this name already exists" };

  await prisma.category.create({
    data: {
      name: parsed.data.name,
      slug,
      description: parsed.data.description || null,
      icon: parsed.data.icon || null,
      imageUrl: parsed.data.imageUrl || null,
      sortOrder: parsed.data.sortOrder,
      isActive: parsed.data.isActive,
    },
  });
  revalidatePath("/admin/categories");
  revalidatePath("/");
  return { ok: true };
}

export async function updateCategory(id: string, input: unknown): Promise<AdminCategoryState> {
  await requireAdmin("/admin/categories");
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid category", fieldErrors: fieldErrors(parsed.error) };

  const slug = slugify(parsed.data.slug || parsed.data.name);
  const clash = await prisma.category.findUnique({ where: { slug } });
  if (clash && clash.id !== id) return { error: "A category with this name already exists" };

  await prisma.category.update({
    where: { id },
    data: {
      name: parsed.data.name,
      slug,
      description: parsed.data.description || null,
      icon: parsed.data.icon || null,
      imageUrl: parsed.data.imageUrl || null,
      sortOrder: parsed.data.sortOrder,
      isActive: parsed.data.isActive,
    },
  });
  revalidatePath("/admin/categories");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<AdminCategoryState> {
  await requireAdmin("/admin/categories");
  const count = await prisma.product.count({
    where: { categoryId: id, status: { not: "ARCHIVED" } },
  });
  if (count > 0) return { error: `Cannot delete: ${count} products still use this category` };

  const usedEver = await prisma.product.count({ where: { categoryId: id } });
  if (usedEver > 0) {
    await prisma.category.update({ where: { id }, data: { isActive: false } });
    revalidatePath("/admin/categories");
    return { ok: true };
  }

  await prisma.category.delete({ where: { id } });
  revalidatePath("/admin/categories");
  revalidatePath("/");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { reviewSchema, fieldErrors } from "@/lib/validators";

type ProductRef = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

const toggleSchema = z.object({ productId: z.string().min(1) });

export async function toggleWishlist(input: unknown): Promise<{ ok: boolean; added?: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid input" };

  const product = await prisma.product.findUnique({
    where: { id: parsed.data.productId },
    select: { id: true, status: true },
  });
  if (!product || product.status !== "ACTIVE") return { ok: false, error: "Product not found" };

  const wishlist = await prisma.wishlist.upsert({
    where: { userId: user.id },
    create: { userId: user.id },
    update: {},
  });

  const existing = await prisma.wishlistItem.findUnique({
    where: { wishlistId_productId: { wishlistId: wishlist.id, productId: product.id } },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    revalidatePath("/wishlist");
    return { ok: true, added: false };
  }

  await prisma.wishlistItem.create({
    data: { wishlistId: wishlist.id, productId: product.id },
  });
  revalidatePath("/wishlist");
  return { ok: true, added: true };
}

export async function submitReview(input: unknown): Promise<ProductRef> {
  const user = await requireUser();
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid review", fieldErrors: fieldErrors(parsed.error) };

  const product = await prisma.product.findUnique({ where: { id: parsed.data.productId } });
  if (!product || product.status !== "ACTIVE") return { error: "Product not found" };

  // Verified purchase: has this user bought the product previously?
  const purchased = await prisma.orderItem.count({
    where: {
      productId: product.id,
      order: { userId: user.id, status: "DELIVERED" },
    },
  });

  try {
    await prisma.review.upsert({
      where: { userId_productId: { userId: user.id, productId: product.id } },
      create: {
        userId: user.id,
        productId: product.id,
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        comment: parsed.data.comment,
        isVerifiedPurchase: purchased > 0,
      },
      update: {
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        comment: parsed.data.comment,
        isVerifiedPurchase: purchased > 0,
      },
    });

    // Recompute the rating aggregates in bulk (ratingSum is 0 for deleted/replaced rows)
    const agg = await prisma.review.aggregate({
      where: { productId: product.id },
      _count: { id: true },
    });
    const ratingSum = await prisma.review.aggregate({
      where: { productId: product.id },
      _sum: { rating: true },
    });
    const count = agg._count.id;
    const sum = ratingSum._sum.rating ?? 0;
    await prisma.product.update({
      where: { id: product.id },
      data: {
        reviewCount: count,
        ratingSum: sum,
        avgRating: count > 0 ? Math.round((sum / count) * 10) / 10 : 0,
      },
    });
  } catch {
    return { error: "Could not save your review" };
  }

  revalidatePath(`/product/${product.slug}`);
  return { ok: true };
}

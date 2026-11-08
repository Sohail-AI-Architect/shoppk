"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { profileUpdateSchema, fieldErrors } from "@/lib/validators";

export type ProfileState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

export async function updateProfile(input: unknown): Promise<ProfileState> {
  const user = await requireUser("/account");
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid profile", fieldErrors: fieldErrors(parsed.error) };

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone || null,
      },
    });
  } catch {
    return { error: "Could not update your profile" };
  }
  revalidatePath("/account");
  return { ok: true };
}

export async function getMyOrders() {
  const user = await requireUser("/account/orders");
  return prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true, payment: true },
  });
}

export async function getMyOrder(orderId: string, userId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, userId },
    include: { items: { include: { product: { select: { slug: true } } } }, payment: true },
  });
}

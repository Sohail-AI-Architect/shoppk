"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { addressSchema, fieldErrors } from "@/lib/validators";

export type AddressState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

/** Empty-string -> null so optional DB columns stay clean. */
function orNull(value: string | null | undefined): string | null {
  const t = (value ?? "").trim();
  return t ? t : null;
}

export async function saveAddress(input: unknown): Promise<AddressState> {
  const user = await requireUser("/account/addresses");
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid address", fieldErrors: fieldErrors(parsed.error) };

  const addr = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      if (addr.isDefault) {
        await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      }
      const existingCount = await tx.address.count({ where: { userId: user.id } });
      await tx.address.create({
        data: {
          label: addr.label,
          recipientName: addr.recipientName,
          phone: addr.phone,
          line1: addr.line1,
          houseNumber: orNull(addr.houseNumber),
          area: orNull(addr.area),
          block: orNull(addr.block),
          city: addr.city,
          district: orNull(addr.district),
          province: addr.province,
          postalCode: orNull(addr.postalCode),
          country: orNull(addr.country),
          latitude: addr.latitude ?? null,
          longitude: addr.longitude ?? null,
          line2: orNull(addr.line2),
          userId: user.id,
          isDefault: addr.isDefault || existingCount === 0,
        },
      });
    });
  } catch {
    return { error: "Could not save the address" };
  }
  revalidatePath("/account/addresses");
  return { ok: true };
}

export async function updateAddress(id: string, input: unknown): Promise<AddressState> {
  const user = await requireUser("/account/addresses");
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid address", fieldErrors: fieldErrors(parsed.error) };

  const existing = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: "Address not found" };

  try {
    await prisma.$transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      }
      await tx.address.update({
        where: { id },
        data: {
          label: parsed.data.label,
          recipientName: parsed.data.recipientName,
          phone: parsed.data.phone,
          line1: parsed.data.line1,
          houseNumber: orNull(parsed.data.houseNumber),
          area: orNull(parsed.data.area),
          block: orNull(parsed.data.block),
          city: parsed.data.city,
          district: orNull(parsed.data.district),
          province: parsed.data.province,
          postalCode: orNull(parsed.data.postalCode),
          country: orNull(parsed.data.country),
          latitude: parsed.data.latitude ?? null,
          longitude: parsed.data.longitude ?? null,
          line2: orNull(parsed.data.line2),
        },
      });
    });
  } catch {
    return { error: "Could not update the address" };
  }
  revalidatePath("/account/addresses");
  return { ok: true };
}

export async function deleteAddress(id: string): Promise<AddressState> {
  const user = await requireUser("/account/addresses");
  const existing = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: "Address not found" };
  await prisma.address.delete({ where: { id } });
  revalidatePath("/account/addresses");
  return { ok: true };
}

export async function setDefaultAddress(id: string): Promise<AddressState> {
  const user = await requireUser("/account/addresses");
  const existing = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: "Address not found" };
  await prisma.$transaction([
    prisma.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } }),
    prisma.address.update({ where: { id }, data: { isDefault: true } }),
  ]);
  revalidatePath("/account/addresses");
  return { ok: true };
}

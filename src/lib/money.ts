import { Prisma } from "@prisma/client";

type Money = number | string | Prisma.Decimal | null | undefined;

const nf = new Intl.NumberFormat("en-PK", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function toNumber(value: Money): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return parseFloat(value) || 0;
  return Number(value.toString());
}

export function formatPrice(value: Money) {
  return `Rs ${nf.format(Math.round(toNumber(value)))}`;
}

export function discountPercent(price: Money, comparePrice: Money) {
  const p = toNumber(price);
  const c = toNumber(comparePrice);
  if (!c || c <= p) return 0;
  return Math.round(((c - p) / c) * 100);
}

export const SHIPPING_FEE = 249;
export const FREE_SHIPPING_MINIMUM = 3000;

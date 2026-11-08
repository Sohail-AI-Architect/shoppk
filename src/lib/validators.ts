import { z } from "zod";
import { isValidPkPhone, normalizePkPhone, PK_PHONE_INVALID_MSG } from "./phone";

const pkPhoneField = z
  .string()
  .trim()
  .max(20)
  .refine(isValidPkPhone, PK_PHONE_INVALID_MSG)
  .transform(normalizePkPhone);

// ---------------------------------------------------------------------------
// Auth-ish / profile
// ---------------------------------------------------------------------------

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  phone: pkPhoneField,
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v === "" || isValidPkPhone(v), PK_PHONE_INVALID_MSG)
    .transform(normalizePkPhone),
});

// ---------------------------------------------------------------------------
// Address
// ---------------------------------------------------------------------------

export const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

const latitude = z.coerce.number().min(-90).max(90);
const longitude = z.coerce.number().min(-180).max(180);

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z.string().trim().min(2).max(80),
  phone: pkPhoneField,
  line1: z.string().trim().min(5).max(160),
  line2: optionalText(160),
  houseNumber: optionalText(30),
  area: optionalText(80),
  block: optionalText(60),
  city: z.string().trim().min(2).max(60),
  district: optionalText(80),
  province: z.string().trim().min(2).max(60),
  postalCode: optionalText(20),
  country: optionalText(80),
  latitude: latitude.optional(),
  longitude: longitude.optional(),
  isDefault: z.boolean().default(false),
});

export type AddressInput = z.infer<typeof addressSchema>;

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export const checkoutItemSchema = z.object({
  productId: z.string().min(1),
  productVariantId: z.string().min(1).nullable().optional(),
  quantity: z.number().int().min(1).max(20),
});

export const checkoutSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, "Your cart is empty").max(50),
  addressId: z.string().min(1, "Select a delivery address"),
  paymentMethod: z.enum(["COD", "STRIPE"]),
  couponCode: z.string().trim().max(40).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotal: z.number().nonnegative(),
});

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  comment: z.string().trim().min(4, "Review is too short").max(2000),
});

// ---------------------------------------------------------------------------
// Product listing/query
// ---------------------------------------------------------------------------

export const productQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  // The UI links build `?brands=A,B` as a single string. Accept a comma-joined
  // string OR an array so valid filter sets are never silently discarded.
  brands: z
    .union([z.array(z.string().trim().max(60)), z.string().trim().max(600)])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      const parts = Array.isArray(v) ? v : v.split(",");
      const cleaned = parts
        .map((s) => s.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 20);
      return cleaned.length > 0 ? cleaned : undefined;
    }),
  // Numeric filters are user-typed URL params: a single malformed value must
  // drop only that field, never the whole query (q/sort/rating/price/page).
  minPrice: z.coerce.number().nonnegative().optional().catch(undefined),
  maxPrice: z.coerce.number().nonnegative().optional().catch(undefined),
  minRating: z.coerce.number().min(0).max(5).optional().catch(undefined),
  sort: z
    .enum(["popular", "newest", "price-asc", "price-desc", "rating"])
    .default("popular")
    .catch("popular"),
  page: z.coerce.number().int().min(1).max(500).default(1).catch(1),
  perPage: z.coerce.number().int().min(1).max(60).default(24).catch(24),
});

export type ProductQuery = z.infer<typeof productQuerySchema>;

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

const optionalDecimal = z.coerce.number().nonnegative().optional();

export const productVariantInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  attributes: z.record(z.string(), z.string().max(60)).default({}),
  sku: z.string().trim().min(3).max(40),
  price: optionalDecimal,
  comparePrice: optionalDecimal,
  stock: z.coerce.number().int().min(0).max(99999),
  isActive: z.boolean().default(true),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(3).max(200),
  slug: z.string().trim().max(200).optional().or(z.literal("")),
  description: z.string().trim().min(10).max(10000),
  highlights: z.array(z.string().trim().max(300)).max(15).default([]),
  brand: z.string().trim().max(80).optional().or(z.literal("")),
  categoryId: z.string().trim().min(1, "Select a category"),
  price: z.coerce.number().positive("Price must be positive"),
  comparePrice: optionalDecimal,
  stock: z.coerce.number().int().min(0).max(99999),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
  isFeatured: z.boolean().default(false),
  images: z.array(z.string().trim().url("Invalid image URL")).max(10).default([]),
  variants: z.array(productVariantInputSchema).max(50).default([]),
});

export type ProductInput = z.infer<typeof productInputSchema>;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(80).optional().or(z.literal("")),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  icon: z.string().trim().max(40).optional().or(z.literal("")),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;

export const couponInputSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,30}$/, "3-30 chars, letters/numbers/dashes only"),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.coerce.number().positive("Value must be positive"),
  minSubtotal: optionalDecimal,
  maxDiscount: optionalDecimal,
  usageLimit: z.coerce.number().int().min(1).optional(),
  perUserLimit: z.coerce.number().int().min(1).max(100).default(1),
  startsAt: z.string().optional().or(z.literal("")),
  expiresAt: z.string().optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export type CouponInput = z.infer<typeof couponInputSchema>;

export const orderStatusUpdateSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum(["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"]),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export const inventoryAdjustSchema = z.object({
  productId: z.string().min(1),
  productVariantId: z.string().optional().or(z.literal("")),
  setStock: z.coerce.number().int().min(0).max(99999),
  note: z.string().trim().max(200).optional().or(z.literal("")),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function flattenValidationIssues(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return "Invalid input";
  const path = first.path.length > 0 ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

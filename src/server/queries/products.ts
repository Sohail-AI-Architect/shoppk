import { Prisma, ProductStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/money";
import type { ProductQuery } from "@/lib/validators";

export type ProductListResult = Awaited<ReturnType<typeof listProducts>>;

const listInclude = {
  images: { orderBy: { sortOrder: "asc" as const }, take: 1 },
  category: { select: { name: true, slug: true } },
  variants: { where: { isActive: true }, select: { id: true, name: true, price: true, comparePrice: true, stock: true, attributes: true } },
} satisfies Prisma.ProductInclude;

export async function listProducts(query: ProductQuery) {
  const where: Prisma.ProductWhereInput = {
    status: ProductStatus.ACTIVE,
  };

  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: "insensitive" } },
      { brand: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
    ];
  }

  if (query.category) {
    where.category = { slug: query.category, isActive: true };
  }

  if (query.brands && query.brands.length > 0) {
    where.brand = { in: query.brands, mode: "insensitive" };
  }

  const minPrice = query.minPrice ?? undefined;
  const maxPrice = query.maxPrice ?? undefined;
  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};
    if (minPrice !== undefined) (where.price as Prisma.DecimalFilter).gte = new Prisma.Decimal(minPrice);
    if (maxPrice !== undefined) (where.price as Prisma.DecimalFilter).lte = new Prisma.Decimal(maxPrice);
  }

  if (query.minRating !== undefined && query.minRating > 0) {
    where.avgRating = { gte: query.minRating };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    query.sort === "newest"
      ? { createdAt: "desc" }
      : query.sort === "price-asc"
        ? { price: "asc" }
        : query.sort === "price-desc"
          ? { price: "desc" }
          : query.sort === "rating"
            ? { avgRating: "desc" }
            : { soldCount: "desc" };

  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: listInclude,
      orderBy,
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: items.map((p) => ({
      ...p,
      price: toNumber(p.price),
      comparePrice: p.comparePrice ? toNumber(p.comparePrice) : null,
      variants: p.variants.map((v) => ({
        ...v,
        price: v.price ? toNumber(v.price) : null,
        comparePrice: v.comparePrice ? toNumber(v.comparePrice) : null,
      })),
    })),
    total,
    page: query.page,
    perPage: query.perPage,
    totalPages: Math.max(1, Math.ceil(total / query.perPage)),
  };
}

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      category: true,
      variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { user: { select: { name: true, image: true } } },
      },
    },
  });
  if (!product || product.status !== ProductStatus.ACTIVE) return null;
  return {
    ...product,
    price: toNumber(product.price),
    comparePrice: product.comparePrice ? toNumber(product.comparePrice) : null,
    variants: product.variants.map((v) => ({
      ...v,
      price: v.price ? toNumber(v.price) : null,
      comparePrice: v.comparePrice ? toNumber(v.comparePrice) : null,
      attributes: v.attributes as Record<string, string>,
    })),
  };
}

export async function getProductFilters(categorySlug?: string) {
  const where: Prisma.ProductWhereInput = { status: ProductStatus.ACTIVE };
  if (categorySlug) where.category = { slug: categorySlug, isActive: true };

  const products = await prisma.product.findMany({
    where,
    select: { brand: true, price: true },
  });

  const brands = [
    ...new Set(products.map((p) => p.brand).filter((b): b is string => Boolean(b))),
  ].sort();

  const prices = products.map((p) => toNumber(p.price));
  return {
    brands,
    minPrice: prices.length ? Math.floor(Math.min(...prices)) : 0,
    maxPrice: prices.length ? Math.ceil(Math.max(...prices)) : 100000,
  };
}

export async function getRelatedProducts(categoryId: string, excludeId: string) {
  const items = await prisma.product.findMany({
    where: { categoryId, status: ProductStatus.ACTIVE, id: { not: excludeId } },
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    orderBy: { soldCount: "desc" },
    take: 8,
  });
  return items.map((p) => ({
    ...p,
    price: toNumber(p.price),
    comparePrice: p.comparePrice ? toNumber(p.comparePrice) : null,
  }));
}

export async function getSearchSuggestions(q: string, limit = 8) {
  const query = q.trim();
  if (query.length < 2) return { products: [], categories: [] };

  const [products, categories] = await prisma.$transaction([
    prisma.product.findMany({
      where: {
        status: ProductStatus.ACTIVE,
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { brand: { contains: query, mode: "insensitive" } },
        ],
      },
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
      orderBy: { soldCount: "desc" },
      take: limit,
    }),
    prisma.category.findMany({
      where: {
        isActive: true,
        name: { contains: query, mode: "insensitive" },
      },
      select: { name: true, slug: true },
      take: 4,
    }),
  ]);

  return {
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      imageUrl: p.images[0]?.url ?? null,
      price: toNumber(p.price),
    })),
    categories,
  };
}

export async function getFeaturedProducts(limit = 12) {
  const items = await prisma.product.findMany({
    where: { status: ProductStatus.ACTIVE, isFeatured: true },
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: { select: { name: true, slug: true } } },
    orderBy: { soldCount: "desc" },
    take: limit,
  });
  return items.map((p) => ({
    ...p,
    price: toNumber(p.price),
    comparePrice: p.comparePrice ? toNumber(p.comparePrice) : null,
  }));
}

export async function getNewArrivals(limit = 12) {
  const items = await prisma.product.findMany({
    where: { status: ProductStatus.ACTIVE },
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, category: { select: { name: true, slug: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return items.map((p) => ({
    ...p,
    price: toNumber(p.price),
    comparePrice: p.comparePrice ? toNumber(p.comparePrice) : null,
  }));
}

export async function getActiveCategories() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: { where: { status: ProductStatus.ACTIVE } } } } },
  });
}

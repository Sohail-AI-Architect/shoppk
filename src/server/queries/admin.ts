import { Prisma, ProductStatus, OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/money";

// ---------------------------------------------------------------------------
// Admin product queries
// ---------------------------------------------------------------------------

export async function getAdminProducts(opts: {
  q?: string;
  status?: ProductStatus;
  categoryId?: string;
  page?: number;
  perPage?: number;
}) {
  const where: Prisma.ProductWhereInput = {};
  if (opts.q) {
    where.OR = [
      { name: { contains: opts.q, mode: "insensitive" } },
      { brand: { contains: opts.q, mode: "insensitive" } },
      { slug: { contains: opts.q, mode: "insensitive" } },
    ];
  }
  if (opts.status) where.status = opts.status;
  if (opts.categoryId) where.categoryId = opts.categoryId;

  const page = opts.page ?? 1;
  const perPage = opts.perPage ?? 20;

  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: { select: { id: true, name: true, stock: true, isActive: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: items.map((p) => ({
      ...p,
      price: toNumber(p.price),
      comparePrice: p.comparePrice ? toNumber(p.comparePrice) : null,
    })),
    total,
    page,
    perPage,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function getAdminProductById(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: { orderBy: { createdAt: "asc" } },
      category: true,
    },
  });
  if (!product) return null;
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

// ---------------------------------------------------------------------------
// Admin order queries
// ---------------------------------------------------------------------------

export async function getAdminOrders(opts: {
  status?: OrderStatus;
  q?: string;
  page?: number;
  perPage?: number;
}) {
  const where: Prisma.OrderWhereInput = {};
  if (opts.status) where.status = opts.status;
  if (opts.q) {
    where.OR = [
      { orderNumber: { contains: opts.q, mode: "insensitive" } },
      { shippingName: { contains: opts.q, mode: "insensitive" } },
      { shippingPhone: { contains: opts.q, mode: "insensitive" } },
      { user: { email: { contains: opts.q, mode: "insensitive" } } },
    ];
  }

  const page = opts.page ?? 1;
  const perPage = opts.perPage ?? 20;

  const [items, total, statusCounts] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: {
        user: { select: { email: true, name: true } },
        items: { select: { name: true, quantity: true } },
        payment: { select: { method: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.order.count({ where }),
    // Same `where` as the list so the status chips reflect the active filter.
    prisma.order.groupBy({ by: ["status"], orderBy: [{ status: "asc" }], where, _count: { id: true } }),
  ]);

  return {
    items: items.map((o) => ({
      ...o,
      subtotal: toNumber(o.subtotal),
      total: toNumber(o.total),
    })),
    total,
    page,
    perPage,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
    statusCounts: statusCounts.map((s) => ({
      status: s.status,
      count: (s._count as { id?: number } | undefined)?.id ?? 0,
    })),
  };
}

export async function getAdminOrderById(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { email: true, name: true, phone: true } },
      items: { include: { product: { select: { slug: true } } } },
      payment: true,
    },
  });
  if (!order) return null;
  return {
    ...order,
    subtotal: toNumber(order.subtotal),
    shipping: toNumber(order.shipping),
    discount: toNumber(order.discount),
    total: toNumber(order.total),
  };
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export async function getAdminCustomers(opts: { q?: string; role?: string; page?: number; perPage?: number }) {
  const where: Prisma.UserWhereInput = {};
  if (opts.role === "ADMIN" || opts.role === "CUSTOMER") {
    where.role = opts.role;
  }
  if (opts.q) {
    where.OR = [
      { email: { contains: opts.q, mode: "insensitive" } },
      { name: { contains: opts.q, mode: "insensitive" } },
      { phone: { contains: opts.q } },
    ];
  }

  const page = opts.page ?? 1;
  const perPage = opts.perPage ?? 20;

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { orders: true } },
      orders: { where: { status: { not: "CANCELLED" } }, select: { total: true } },
    },
    skip: (page - 1) * perPage,
    take: perPage,
  });

  const total = await prisma.user.count({ where });

  return {
    items: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      image: u.image,
      createdAt: u.createdAt,
      orderCount: u._count.orders,
      lifetimeSpend: u.orders.reduce((sum, o) => sum + toNumber(o.total), 0),
    })),
    total,
    page,
    perPage,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

// ---------------------------------------------------------------------------
// Dashboard stats / analytics
// ---------------------------------------------------------------------------

export async function getDashboardStats() {
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [orderAgg, revenueAgg, customerCount, productCount, activeProducts, lowStock, recentOrders, statusCounts] =
    await prisma.$transaction([
      prisma.order.aggregate({
        where: { status: { not: "CANCELLED" } },
        _count: { id: true },
        _sum: { total: true },
      }),
      prisma.order.aggregate({
        where: { status: { not: "CANCELLED" }, createdAt: { gte: since } },
        _sum: { total: true },
      }),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.product.count(),
      prisma.product.count({ where: { status: "ACTIVE" } }),
      prisma.product.findMany({
        where: { status: "ACTIVE", stock: { lte: 5 } },
        select: { id: true, name: true, slug: true, stock: true, images: { take: 1, orderBy: { sortOrder: "asc" } } },
        orderBy: { stock: "asc" },
        take: 6,
      }),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true, email: true } }, payment: { select: { method: true, status: true } } },
      }),
      prisma.order.groupBy({ by: ["status"], orderBy: [{ status: "asc" }], _count: { id: true } }),
    ]);

  // Revenue by day for the last 30 days (SQL group by date)
  const daily = await prisma.$queryRaw<{ day: Date; revenue: string; orders: number }[]>`
    SELECT date_trunc('day', "createdAt") AS "day",
           SUM("total")::text AS "revenue",
           COUNT(*)::int AS "orders"
    FROM "Order"
    WHERE "createdAt" >= ${since} AND "status" != 'CANCELLED'
    GROUP BY 1
    ORDER BY 1 ASC`;

  const topProducts = await prisma.orderItem.groupBy({
    by: ["productId", "name"],
    _sum: { quantity: true, lineTotal: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 6,
  });

  const topCategories = await prisma.$queryRaw<{ name: string; revenue: string; units: number }[]>`
    SELECT c."name" AS "name", SUM(oi."lineTotal")::text AS "revenue", SUM(oi."quantity")::int AS "units"
    FROM "OrderItem" oi
    JOIN "Product" p ON p."id" = oi."productId"
    JOIN "Category" c ON c."id" = p."categoryId"
    JOIN "Order" o ON o."id" = oi."orderId"
    WHERE o."status" != 'CANCELLED'
    GROUP BY c."name"
    ORDER BY SUM(oi."lineTotal") DESC
    LIMIT 6`;

  return {
    totalRevenue: revenueAgg._sum.total ? toNumber(revenueAgg._sum.total) : 0,
    lifetimeRevenue: orderAgg._sum.total ? toNumber(orderAgg._sum.total) : 0,
    orderCount: orderAgg._count.id,
    customerCount,
    productCount,
    activeProducts,
    lowStock,
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      createdAt: o.createdAt,
      total: toNumber(o.total),
      userName: o.user.name ?? o.user.email,
      method: o.payment?.method ?? "COD",
    })),
    statusCounts: statusCounts.map((s) => ({
      status: s.status,
      count: (s._count as { id?: number } | undefined)?.id ?? 0,
    })),
    daily: daily.map((d) => ({
      day: d.day.toISOString().slice(0, 10),
      revenue: Number(d.revenue ?? 0),
      orders: d.orders,
    })),
    topProducts: topProducts.map((t) => ({
      productId: t.productId,
      name: t.name,
      units: t._sum.quantity ?? 0,
      revenue: t._sum.lineTotal ? toNumber(t._sum.lineTotal) : 0,
    })),
    topCategories: topCategories.map((c) => ({
      name: c.name,
      revenue: Number(c.revenue ?? 0),
      units: c.units,
    })),
  };
}

export async function getSalesAnalytics() {
  const now = new Date();
  const since90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

  const [orderStats, avgOrderValue, toShip, delivered, cancelled] = await prisma.$transaction([
    prisma.order.aggregate({ where: { status: { not: "CANCELLED" }, createdAt: { gte: since90 } }, _sum: { total: true }, _count: { id: true } }),
    prisma.order.aggregate({ where: { status: { not: "CANCELLED" } }, _avg: { total: true } }),
    prisma.order.count({ where: { status: { in: ["PENDING", "CONFIRMED", "PACKED", "SHIPPED"] } } }),
    prisma.order.count({ where: { status: "DELIVERED" } }),
    prisma.order.count({ where: { status: "CANCELLED" } }),
  ]);

  const byStatusPayment = await prisma.payment.groupBy({
    by: ["method", "status"],
    _count: { id: true },
    _sum: { amount: true },
  });

  return {
    ninetyDayRevenue: orderStats._sum.total ? toNumber(orderStats._sum.total) : 0,
    ninetyDayOrders: orderStats._count.id,
    avgOrderValue: toNumber(avgOrderValue._avg.total),
    toShip,
    delivered,
    cancelled,
    payments: byStatusPayment.map((p) => ({
      method: p.method,
      status: p.status,
      count: p._count.id,
      amount: p._sum.amount ? toNumber(p._sum.amount) : 0,
    })),
  };
}

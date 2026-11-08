import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
const main = async () => {
  const picsumImg = await p.productImage.count({ where: { url: { contains: "picsum" } } });
  const picsumItem = await p.orderItem.count({ where: { imageUrl: { contains: "picsum" } } });
  console.log("stale picsum product images:", picsumImg, "| order items:", picsumItem);

  const cat = await p.category.findUnique({
    where: { slug: "mobiles-tablets" },
    include: { products: { include: { images: { orderBy: { sortOrder: "asc" } } } } },
  });
  for (const prod of cat?.products ?? []) {
    console.log(
      prod.name,
      "->",
      prod.images.length,
      "imgs:",
      prod.images[0]?.url.split("/").pop() ?? "NONE"
    );
  }

  const noImg = await p.product.count({ where: { images: { none: {} } } });
  console.log("products missing images:", noImg);

  const imgsPer = await p.product.findMany({
    include: { _count: { select: { images: true } } },
  });
  console.log("avg images/product:", (imgsPer.reduce((s, x) => s + x._count.images, 0) / (imgsPer.length || 1)).toFixed(2));
  await p.$disconnect();
};
main()
  .catch((e) => { console.error(e); process.exit(1); });

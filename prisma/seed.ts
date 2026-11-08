import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { PrismaClient, ProductStatus, OrderStatus, PaymentStatus, PaymentMethod } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";

const prisma = new PrismaClient();

// Read admin credentials from .env (dotenv/config above guarantees they exist
// even when the seed is run directly with `npx tsx prisma/seed.ts`).
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@shoppk.pk";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin@1234";

// Verified, subject-relevant product photos (per product name), collected and
// HEAD-checked by `node prisma/collect-images.mjs`. Three URLs per product.
const productImages: Record<string, string[]> = JSON.parse(
  readFileSync(resolve(join(process.cwd(), "prisma", "product-images.json")), "utf8")
);

// Merged view: entries can be keyed by the seeded product name OR its slug.
const imageIndex = new Map<string, string[]>();
for (const [key, urls] of Object.entries(productImages)) {
  imageIndex.set(key, urls);
  imageIndex.set(slugify(key), urls);
}

type ProductSeed = {
  name: string;
  category: string;
  brand: string;
  price: number;
  comparePrice?: number;
  stock: number;
  highlights: string[];
  description: string;
  featured?: boolean;
  variants?: { name: string; attributes: Record<string, string>; price?: number; stock: number }[];
};

function p(
  name: string,
  category: string,
  brand: string,
  price: number,
  comparePrice: number | undefined,
  highlights: string[],
  description: string,
  opts: { featured?: boolean; stock?: number; variants?: ProductSeed["variants"] } = {}
): ProductSeed {
  return {
    name,
    category,
    brand,
    price,
    comparePrice,
    stock: opts.stock ?? 30 + ((name.length * 7) % 50),
    highlights,
    description,
    featured: opts.featured,
    variants: opts.variants,
  };
}

const categories = [
  { name: "Mobiles & Tablets", slug: "mobiles-tablets", icon: "Smartphone", description: "Phones, tablets and accessories" },
  { name: "Electronics", slug: "electronics", icon: "Headphones", description: "Audio, gadgets, computers" },
  { name: "Men's Fashion", slug: "mens-fashion", icon: "Shirt", description: "Clothing and shoes for men" },
  { name: "Women's Fashion", slug: "womens-fashion", icon: "Shirt", description: "Clothing and shoes for women" },
  { name: "Home & Kitchen", slug: "home-kitchen", icon: "CookingPot", description: "Appliances and household goods" },
  { name: "Beauty & Care", slug: "beauty-care", icon: "Sparkles", description: "Skincare, fragrance, grooming" },
  { name: "Sports & Fitness", slug: "sports-fitness", icon: "Dumbbell", description: "Gear for training and outdoors" },
  { name: "Toys & Baby", slug: "toys-baby", icon: "Baby", description: "Kids toys and baby essentials" },
  { name: "Groceries", slug: "groceries", icon: "ShoppingBasket", description: "Everyday pantry staples" },
];

const products: ProductSeed[] = [
  p("Galaxy Pro Wireless Earbuds", "electronics", "Galaxio", 4999, 7999,
    ["40-hour battery life with charging case", "Active noise cancellation", "IPX5 water resistance"],
    "Immersive sound with deep bass and crystal-clear calls. Touch controls, low-latency gaming mode and instant pairing make these the everyday choice for music and calls on the go.",
    { featured: true }),
  p("PowerTrek Fast Charger 65W", "electronics", "PowerTrek", 2450, 3200,
    ["GaN technology - smaller and cooler", "65W USB-C PD output", "Charges laptop, phone and tablet"],
    "Charge your laptop and phone at full speed from one compact brick. GaN chipset runs cool while delivering up to 65W through USB-C Power Delivery.",
    { featured: true }),
  p("NovaBook 14 Ultrabank Laptop", "electronics", "NovaTech", 128000, 145000,
    ["Intel Core i7, 16GB RAM, 512GB SSD", "14-inch FHD IPS display", "Backlit keyboard, fingerprint reader"],
    "A thin, light workhorse that travels well. Long all-day battery, fast NVMe storage and a bright anti-glare panel for productivity anywhere.",
    { stock: 12 }),
  p("SoundWave Bluetooth Party Speaker", "electronics", "SoundWave", 7999, 9999,
    ["20W stereo output", "RGB LED ambient lights", "IPX6 splash proof, 12h playtime"],
    "Turn any room into a party. Punchy 20W drivers, glowing light sync and a rugged splash-proof body with 12 hours of playtime.",
    { featured: true }),
  p("4K Action Camera Pro", "electronics", "CamX", 15600, 18900,
    ["4K60 video with image stabilization", "131ft waterproof case included", "2x 1000mAh batteries"],
    "Vlogging-ready action camera with stabilized 4K footage, wide field of view and a full accessory kit for bike, snorkel and helmet mounts."),

  p("SmartFone X7 Pro 8GB/256GB", "mobiles-tablets", "SmartFone", 74999, 84999,
    ["6.7-inch AMOLED 120Hz display", "108MP triple camera system", "5000mAh battery with 67W turbo charge"],
    "Flagship experience without the flagship price. Gorgeous AMOLED screen, versatile triple cameras and all-day battery with blazing fast charging.",
    { featured: true, stock: 15 }),
  p("AeroTab Mini 8 Tablet", "mobiles-tablets", "Aero", 24500, undefined,
    ["8-inch HD display", "32GB storage, expandable", "Brushed metal unibody"],
    "A handbag-friendly tablet for reading, videos and video calls. Smooth single-hand UI and months of standby battery."),
  p("TurboScribe Smartwatch Fit", "mobiles-tablets", "SmartFone", 8900, 11900,
    ["AMOLED always-on display", "SpO2, heart-rate and sleep tracking", "100+ workout modes"],
    "Keep tabs on your health with medical-grade sensors wrapped in a 1.4-inch AMOLED watch. Push notifications and remote camera shutter included.",
    { featured: true }),
  p("Clarity Pro Smartphone Case Kit", "mobiles-tablets", "CraftX", 1290, 1690,
    ["Military-grade drop protection", "Shock absorbing corners", "Non-yellowing clear back"],
    "Protects your phone from 1.5m drops with reinforced corners while staying crystal-clear and pocket friendly."),
  p("ZoomCam Kids Tablet 10", "mobiles-tablets", "ZoomCam", 23990, 27990,
    ["10-inch display, 4GB RAM", "Parental controls with safe browsing", "Shock-proof kid-safe bumper"],
    "A safe, affordable tablet for school and play with granular parental controls, curated kids content and a drop-tested bumper case."),

  p("Classic Oxford Cotton Shirt", "mens-fashion", "UrbanSir", 3150, 4500,
    ["100% breathable cotton oxford", "Easy-iron wrinkle resistant finish", "Tailored regular fit"],
    "A wardrobe staple that works from boardroom to cafe buttoned or open collar variety durable softening wash after wash.",
    { featured: true, variants: [
      { name: "Small", attributes: { size: "S" }, stock: 15 },
      { name: "Medium", attributes: { size: "M" }, stock: 25 },
      { name: "Large", attributes: { size: "L" }, stock: 20 },
      { name: "Extra Large", attributes: { size: "XL" }, stock: 8 },
    ] }),
  p("SneakPeak Running Shoes", "mens-fashion", "SneakPeak", 6800, 8900,
    ["Responsive EVA midsole", "Breathable knit upper", "Anti-slip rubber outsole"],
    "Light on feet with responsive cushioning for daily jogs and long walks. The knit upper hugs without pressure points.",
    { variants: [
      { name: "Size 7", attributes: { size: "7" }, stock: 12 },
      { name: "Size 8", attributes: { size: "8" }, stock: 18 },
      { name: "Size 9", attributes: { size: "9" }, stock: 22 },
      { name: "Size 10", attributes: { size: "10" }, stock: 14 },
    ] }),
  p("Forge Denim Jacket", "mens-fashion", "Forge", 7250, 9200,
    ["Heavyweight 14oz denim", "YKK antique buttons", "All-season sherpa lining"],
    "A trucker-style jacket that breaks in beautifully. Heavy denim, sturdy hardware and a warm sherpa lining for winter evenings."),
  p("EveryDay Polo Pack (2 pcs)", "mens-fashion", "UrbanSir", 2790, 3500,
    ["Value pack of two polos", "Piqué cotton, extra stretch", "Keeps color wash after wash"],
    "Soft piqué cotton polos that resist fading and pilling. Two of them, one classic black and one cool grey."),

  p("Ruffle Chiffon Lawn Dress Dairy", "womens-fashion", "Zeenat", 5400, 6900,
    ["Original Pakistani lawn", "Flowing ruffle hem", "Full stitched with belt"],
    "Our designer lawn dress with airy chiffon dupatta and detailed screen print. Ideal for events and gatherings.",
    { featured: true, stock: 18, variants: [
      { name: "Small", attributes: { size: "S" }, stock: 6 },
      { name: "Medium", attributes: { size: "M" }, stock: 7 },
      { name: "Large", attributes: { size: "L" }, stock: 5 },
    ] }),
  p("Pearlite Handbag Leather", "womens-fashion", "Lumié", 8900, 11500,
    ["Premium vegan leather", "Adjustable shoulder strap", "Fits a 14-inch laptop"],
    "Structured everyday handbag with gold clasps, inner pockets, and a detachable sling.",
    { featured: true }),
  p("Shalwar Kameez Cotton Trio", "womens-fashion", "Zeenat", 4900, undefined,
    ["Three-piece stitched suit", "Cambric trouser and shirt", "Machine embroidered collar"],
    "A pocket-friendly three-piece crafted in soft cambric with a chic embroidered neckline.",
    { variants: [
      { name: "Small", attributes: { size: "S" }, stock: 10 },
      { name: "Medium", attributes: { size: "M" }, stock: 14 },
      { name: "Large", attributes: { size: "L" }, stock: 9 },
    ] }),
  p("GlowStep Block Heels", "womens-fashion", "GlowStep", 3600, 4700,
    ["3-inch block heel", "Memory foam sole", "Faux suede finish"],
    "Comfortable all-day block heels that pivot from desk to supper without a wobble."),

  p("Air Fryer XL 5.5L", "home-kitchen", "ChefEase", 14900, 19900,
    ["Oil-free frying with 85% less fat", "5.5L family capacity", "8 preset functions"],
    "Crispy fries, juicy roast chicken and reheated leftovers that taste fresh. The 5.5L basket suits a family of five with adjustable presets.",
    { featured: true }),
  p("Vortex Susaji Juicer Blender", "home-kitchen", "ChefEase", 7900, 9900,
    ["600W powerful copper motor", "Unbreakable 1.5L jar", "Twelve-month warranty"],
    "One machine for fresh juice, smoothies and marinades with a leak-proof blender twist-to-lock lid."),
  p("Nordic 24-Pc Dinner Set", "home-kitchen", "NordicHome", 11200, 14000,
    ["Microwave and dishwasher safe", "Scratch resistant vitrified porcelain", "Service for six"],
    "Dine elegantly every night with a modern matte glaze set that resists chips and scratches."),
  p("LuxeFoam Mattress Queen", "home-kitchen", "SleepCraft", 38900, 47900,
    ["Cool gel memory foam top", "Medium-firm orthopedic support", "10-year warranty"],
    "Sleep better with pressure-reliving cool gel foam layered over high-density support. Rolled packaging expands to full size within a day.",
    { stock: 10 }),
  p("GlowLamp Smart LED Strip 5m", "home-kitchen", "GlowLamp", 1850, 2600,
    ["16 million colors via app", "Music sync mode", "Cuttable and re-attachable"],
    "Transform any shelf or bedframe into ambient mood lighting with music syncing and voice scheduling.",
    { featured: true }),

  p("Glowboost Vitamin C Serum", "beauty-care", "Glowboost", 2450, 3200,
    ["15% stabilized vitamin C", "Brightens and fades dark spots", "Fragrance-free formula"],
    "Dermat-grade 15% Vitamin C serum with hyaluronic acid for a hydrated, even glow. Made for the Pakistani sun-belt climate.",
    { featured: true, stock: 45 }),
  p("PureLock Shampoo Repair", "beauty-care", "PureLock", 1290, 1590,
    ["Repairs damaged hair bonds", "Sulfate and paraben free", "Suitable for colored hair"],
    "A gentle daily shampoo that rebuilds broken keratin bonds to stop breakage and split ends."),
  p("Velvet Matte Lipstick Trio", "beauty-care", "Velvet", 1750, 2300,
    ["Non-drying matte formula", "Six hours of wear", "Travel-friendly mini trio"],
    "Three universally flattering matte shades (Rosé, Brick Red, Nude) that stay through tea and dinner."),
  p("Men's Beard Grooming Kit", "beauty-care", "GroomPK", 2890, 3800,
    ["Beard oil + balm + comb", "Cedarwood and jojoba formula", "Great as a gift set"],
    "Everything for a soft, itch-free beard: nourishing oil, light-hold balm and a comb in a gift-ready box."),

  p("FlexCore Adjustable Dumbbells 20kg", "sports-fitness", "FlexCore", 12900, 16900,
    ["Pairs of 2kg to 10kg plates", "Knurled steel bars", "Space-saving stand sold separately"],
    "Replace a rack of dumbbells with one adjustable pair. Quick-lock collars change weight in seconds.",
    { featured: true }),
  p("TrackStar Yoga Mat 6mm", "sports-fitness", "TrackStar", 2100, 2900,
    ["Anti-slip TPE", "Cushioned 6mm comfort", "Cotton carry strap included"],
    "A wide, cushioned mat that grips hardwood and tile floors with no smell and easy rolling."),
  p("TrailPulse Cycling Helmet", "sports-fitness", "TrailPulse", 3300, 4200,
    ["Impact absorbing EPS foam", "21 cooling vents", "CPSC certified"],
    "Featherweight helmet with dial-fit retention so it stays put over every pothole."),

  p("BrickTown 480-Pc Building Set", "toys-baby", "BrickTown", 3850, 4900,
    ["480 compatible blocks", "Educational creativity STEM", "Storage box with sorting lid"],
    "Hours of constructive play with brightly colored, safe-to-chew age 3+ bricks that fit leading name brands.",
    { featured: true }),
  p("CuddleCloud Baby Romper 3-Pack", "toys-baby", "CuddleCloud", 2450, 3100,
    ["100% organic combed cotton", "Snap closures for quick changes", "Machine washable"],
    "Buttery-soft organic rompers that protect newborn skin, sized for 3-6 months."),
  p("RocketBot Remote Control Car", "toys-baby", "RocketBot", 4200, 5400,
    ["2 rechargeable battery packs", "360 degree stunt flips", "Cool LED headlights"],
    "This RC car races and flips over obstacles - two batteries keep the fun rolling up to 45 minutes."),

  p("Sindh Basmati Rice 5kg", "groceries", "SindhFarms", 2350, 2750,
    ["Aged 2 years for aroma", "Extra long thin grains", "Vacuum sealed freshness"],
    "Genuine Pakistani Super Basmati with a sweet, nutty aroma that stays separate and fluffy after every cook."),
  p("Golden Tea Mix Chai 900g", "groceries", "GoldenMix", 1150, undefined,
    ["Cardamom enhanced full tea", "Family pack 900g", "Perfect milk chai result"],
    "A tangy-sweet everyday chai blend that needs only sugar and milk. One spoon per cup."),
  p("Cold Pressed Olive Oil 1L", "groceries", "OlivePure", 3200, 3800,
    ["Extra virgin first press", "Sourced from Balochistan gardens", "Dark glass preserves nutrients"],
    "Peppery, bright extra-virgin oil for salads and cooking. Own single-estate pressing keeps it fresh."),
];

type OrderSeedLine = {
  productName: string;
  variantName?: string;
  quantity: number;
};

const reviewSeeds: { productName: string; rating: number; title: string; comment: string; by: string }[] = [
  { productName: "Galaxy Pro Wireless Earbuds", rating: 5, title: "Excellent value", comment: "Used these for a month, ANC works great in rickshaws and battery easily lasts the work week.", by: "customer@shoppk.pk" },
  { productName: "Galaxy Pro Wireless Earbuds", rating: 4, title: "Very good", comment: "Sound quality is punchy, app UI could be simpler. Case is pocket friendly.", by: "sara@shoppk.pk" },
  { productName: "SmartFone X7 Pro 8GB/256GB", rating: 5, title: "Flagship killer", comment: "Camera competes with phones twice the price. Delivery arrived next day in Lahore.", by: "customer@shoppk.pk" },
  { productName: "Air Fryer XL 5.5L", rating: 4, title: "Family favorite", comment: "5.5 liters is genuinely enough for 5 people. Fancy presets save time.", by: "sara@shoppk.pk" },
  { productName: "Glowboost Vitamin C Serum", rating: 5, title: "Visible glow", comment: "Two weeks in and dark spots have faded noticeably. Not sticky at all.", by: "customer@shoppk.pk" },
  { productName: "SneakPeak Running Shoes", rating: 3, title: "Runs small", comment: "Good cushioning but I would size up one. Otherwise solid for the price.", by: "sara@shoppk.pk" },
  { productName: "Classic Oxford Cotton Shirt", rating: 5, title: "Perfect fit", comment: "The fabric breathes in Karachi heat and still looks sharp at the office.", by: "customer@shoppk.pk" },
];

const coupons = [
  { code: "WELCOME10", description: "10% off your first order", type: "PERCENT" as const, value: 10, minSubtotal: 1500, maxDiscount: 1500, usageLimit: 500, perUserLimit: 1 },
  { code: "SAVE500", description: "Rs 500 off orders above Rs 4000", type: "FIXED" as const, value: 500, minSubtotal: 4000, maxDiscount: null, usageLimit: 200, perUserLimit: 1 },
  { code: "BIGSAVE", description: "Rs 2000 off orders above Rs 15000", type: "FIXED" as const, value: 2000, minSubtotal: 15000, maxDiscount: null, usageLimit: 50, perUserLimit: 2 },
];

async function ensureUser(email: string, name: string, password: string, role: "ADMIN" | "CUSTOMER") {
  const user = await prisma.user.upsert({
    where: { email },
    update: { name },
    create: {
      email,
      name,
      emailVerified: true,
      role,
    },
  });

  const account = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });
  if (!account) {
    await prisma.account.create({
      data: {
        id: crypto.randomUUID(),
        // Better Auth resolves the credential account by accountId === user.id;
        // using the email here breaks sign-in for every seeded user.
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: await hashPassword(password),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  } else if (account.accountId !== user.id) {
    // Repair accounts created by older seed versions (accountId = email).
    await prisma.account.update({
      where: { id: account.id },
      data: { accountId: user.id },
    });
  }
  return user;
}

function slugify(input: string) {
  const base = input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return base || `p-${Date.now().toString(36)}`;
}

async function main() {
  console.log("Seeding ShopPK marketplace...");

  // ---- Users ----
  const admin = await ensureUser(ADMIN_EMAIL, "ShopPK Admin", ADMIN_PASSWORD, "ADMIN");
  const customer = await ensureUser("customer@shoppk.pk", "Ahmed Raza", "Customer@123", "CUSTOMER");
  const customer2 = await ensureUser("sara@shoppk.pk", "Sara Malik", "Customer@123", "CUSTOMER");

  // ---- Catalog ----
  // Every category is upserted BEFORE any product is created, so the connect
  // below can never reference a missing category.
  const categoryMap = new Map<string, string>();
  for (const [i, c] of categories.entries()) {
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, icon: c.icon, description: c.description, sortOrder: i },
      create: { name: c.name, slug: c.slug, icon: c.icon, description: c.description, sortOrder: i, isActive: true },
    });
    // Index by both human name and slug so product seeds can use either form.
    categoryMap.set(c.name, cat.id);
    categoryMap.set(c.slug, cat.id);
  }

  const productMap = new Map<string, string>();
  const slugSeen = new Set<string>();
  for (const prod of products) {
    let slug = slugify(prod.name);
    while (slugSeen.has(slug)) slug = `${slug}-${slugSeen.size + 1}`;
    slugSeen.add(slug);

    // Resolve the category id; fail loudly instead of seeding `undefined`.
    const categoryId = categoryMap.get(prod.category) ?? categoryMap.get(prod.category.toLowerCase());
    if (!categoryId) {
      throw new Error(
        `Seed error: product "${prod.name}" references unknown category "${prod.category}". ` +
          `Known categories: ${[...categoryMap.keys()].join(", ")}`
      );
    }

    const product = await prisma.product.upsert({
      where: { slug },
      update: {},
      create: {
        name: prod.name,
        slug,
        description: prod.description,
        highlights: prod.highlights,
        brand: prod.brand,
        category: { connect: { id: categoryId } },
        price: prod.price,
        comparePrice: prod.comparePrice ?? null,
        stock: prod.variants ? prod.variants.reduce((s, v) => s + v.stock, 0) : prod.stock,
        status: ProductStatus.ACTIVE,
        isFeatured: prod.featured ?? false,
        soldCount: 8 + ((prod.name.length * 13) % 120),
        variants: prod.variants
          ? {
              create: prod.variants.map((v) => ({
                name: v.name,
                attributes: v.attributes,
                sku: `${slug.toUpperCase().slice(0, 8)}-${v.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 6)}`,
                price: v.price ?? null,
                stock: v.stock,
                isActive: true,
              })),
            }
          : undefined,
        inventoryLogs: {
          create: {
            delta: prod.variants ? prod.variants.reduce((s, v) => s + v.stock, 0) : prod.stock,
            reason: "restock",
            note: "Initial seed stock",
          },
        },
      },
    });
    productMap.set(prod.name, product.id);
    if (product.slug !== slug) productMap.set(prod.name, product.id);

    // Refresh gallery images on every seed run: delete stale rows and recreate
    // from the verified image map (keyed by product name or slug). Falls back
    // to keeping whatever is on disk when a product has no map entry.
    const images = imageIndex.get(prod.name) ?? imageIndex.get(slug) ?? [];
    if (images.length > 0) {
      await prisma.productImage.deleteMany({ where: { productId: product.id } });
      await prisma.productImage.createMany({
        data: images.map((url, idx) => ({
          productId: product.id,
          url,
          alt: `${prod.name} photo ${idx + 1}`,
          sortOrder: idx,
        })),
      });
    }
  }

  // Keep order-item thumbnails consistent with the refreshed gallery.
  for (const [, productId] of productMap.entries()) {
    const first = await prisma.productImage.findFirst({
      where: { productId },
      orderBy: { sortOrder: "asc" },
    });
    if (!first) continue;
    await prisma.orderItem.updateMany({
      where: { productId, imageUrl: { contains: "picsum.photos" } },
      data: { imageUrl: first.url },
    });
  }

  // ---- Reviews ----
  const reviewerIds = [customer.id, customer2.id];
  for (const r of reviewSeeds) {
    const productId = productMap.get(r.productName);
    if (!productId) continue;
    const userId = r.by === "customer@shoppk.pk" ? reviewerIds[0] : reviewerIds[1];
    const existing = await prisma.review.findUnique({
      where: { userId_productId: { userId, productId } },
    });
    if (existing) continue;
    await prisma.review.create({
      data: {
        userId,
        productId,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        isVerifiedPurchase: true,
      },
    });
  }

  // Recalculate rating aggregates from actual review rows
  const reviewedProducts = await prisma.review.groupBy({
    by: ["productId"],
    _avg: { rating: true },
    _count: { id: true },
    _sum: { rating: true },
  });
  for (const agg of reviewedProducts) {
    await prisma.product.update({
      where: { id: agg.productId },
      data: {
        avgRating: Math.round((agg._avg.rating ?? 0) * 10) / 10,
        reviewCount: agg._count.id,
        ratingSum: agg._sum.rating ?? 0,
      },
    });
  }

  // ---- Coupons ----
  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: { description: c.description, isActive: true },
      create: {
        code: c.code,
        description: c.description,
        type: c.type,
        value: c.value,
        minSubtotal: c.minSubtotal,
        maxDiscount: c.maxDiscount,
        usageLimit: c.usageLimit,
        perUserLimit: c.perUserLimit,
        isActive: true,
      },
    });
  }

  // ---- Addresses ----
  const addr = await prisma.address.upsert({
    where: { id: `addr-${customer.id}` },
    update: {},
    create: {
      id: `addr-${customer.id}`,
      userId: customer.id,
      label: "Home",
      recipientName: "Ahmed Raza",
      phone: "03001234567",
      line1: "House 12, Street 4, Gulberg III",
      city: "Lahore",
      province: "Punjab",
      postalCode: "54660",
      isDefault: true,
    },
  });
  const addr2 = await prisma.address.upsert({
    where: { id: `addr-${customer2.id}` },
    update: {},
    create: {
      id: `addr-${customer2.id}`,
      userId: customer2.id,
      label: "Home",
      recipientName: "Sara Malik",
      phone: "03219876543",
      line1: "Apartment 3B, Clifton Block 5",
      city: "Karachi",
      province: "Sindh",
      postalCode: "75600",
      isDefault: true,
    },
  });

  // ---- Sample orders (populates the admin dashboard) ----
  const orderCount = await prisma.order.count();
  if (orderCount === 0) {
    async function createSampleOrder(
      userId: string,
      user: { name: string; phone: string; line1: string; city: string; province: string },
      lines: OrderSeedLine[],
      status: OrderStatus,
      method: PaymentMethod,
      createdAt: Date
    ) {
      type Line = { productId: string; productVariantId: string | null; name: string; variantName: string | null; imageUrl: string | null; unitPrice: number; quantity: number };
      const resolved: Line[] = [];
      for (const line of lines) {
        const productId = productMap.get(line.productName)!;
        let variantId: string | null = null;
        let unitPrice: number;
        let imageUrl: string | null = null;

        const prod = await prisma.product.findUnique({
          where: { id: productId },
          include: { images: { take: 1 }, variants: true },
        });
        if (!prod) continue;
        imageUrl = prod.images[0]?.url ?? null;
        unitPrice = Number(prod.price);

        if (line.variantName) {
          const variant = prod.variants.find((v) => v.name === line.variantName);
          if (variant) {
            variantId = variant.id;
            unitPrice = variant.price ? Number(variant.price) : unitPrice;
          }
        }
        resolved.push({
          productId,
          productVariantId: variantId,
          name: line.productName,
          variantName: line.variantName ?? null,
          imageUrl,
          unitPrice,
          quantity: line.quantity,
        });
      }

      const subtotal = resolved.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
      const shipping = subtotal >= 3000 ? 0 : 249;
      const total = subtotal + shipping;

      const timeline: { status: string; at: string }[] = [{ status: "PENDING", at: createdAt.toISOString() }];
      if (status !== "PENDING") timeline.push({ status: "CONFIRMED", at: new Date(createdAt.getTime() + 6e6).toISOString() });
      if (["PACKED", "SHIPPED", "DELIVERED"].includes(status))
        timeline.push({ status: "PACKED", at: new Date(createdAt.getTime() + 12e6).toISOString() });
      if (["SHIPPED", "DELIVERED"].includes(status))
        timeline.push({ status: "SHIPPED", at: new Date(createdAt.getTime() + 18e6).toISOString() });
      if (status === "DELIVERED") timeline.push({ status: "DELIVERED", at: new Date(createdAt.getTime() + 30e6).toISOString() });

      const rand = Math.floor(1000 + Math.random() * 9000);
      await prisma.order.create({
        data: {
          orderNumber: `SPK-OLD-${rand}`,
          userId,
          status,
          subtotal,
          shipping,
          discount: 0,
          total,
          shippingName: user.name,
          shippingPhone: user.phone,
          addressSnapshot: {
            label: "Home",
            recipientName: user.name,
            phone: user.phone,
            line1: user.line1,
            city: user.city,
            province: user.province,
          },
          statusTimeline: timeline,
          createdAt,
          deliveredAt: status === "DELIVERED" ? new Date(createdAt.getTime() + 30e6) : null,
          items: {
            create: resolved.map((l) => ({
              productId: l.productId,
              productVariantId: l.productVariantId,
              name: l.name,
              variantName: l.variantName,
              imageUrl: l.imageUrl,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              lineTotal: l.unitPrice * l.quantity,
            })),
          },
          payment: {
            create: {
              method,
              status: status === "DELIVERED" ? PaymentStatus.PAID : PaymentStatus.PENDING,
              amount: total,
            },
          },
        },
      });

      for (const l of resolved) {
        await prisma.product.update({
          where: { id: l.productId },
          data: { soldCount: { increment: l.quantity } },
        });
        if (l.productVariantId) {
          await prisma.productVariant.update({
            where: { id: l.productVariantId },
            data: { stock: { decrement: l.quantity } },
          });
        } else {
          await prisma.product.update({
            where: { id: l.productId },
            data: { stock: { decrement: l.quantity } },
          });
        }
        await prisma.inventory.create({
          data: { productId: l.productId, productVariantId: l.productVariantId, delta: -l.quantity, reason: "order", note: "Sample seed order" },
        });
      }
    }

    const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);

    await createSampleOrder(customer.id,
      { name: "Ahmed Raza", phone: "03001234567", line1: "House 12, Street 4, Gulberg III", city: "Lahore", province: "Punjab" },
      [{ productName: "Galaxy Pro Wireless Earbuds", quantity: 1 }, { productName: "Glowboost Vitamin C Serum", quantity: 2 }],
      OrderStatus.DELIVERED, PaymentMethod.COD, daysAgo(12));

    await createSampleOrder(customer2.id,
      { name: "Sara Malik", phone: "03219876543", line1: "Apartment 3B, Clifton Block 5", city: "Karachi", province: "Sindh" },
      [{ productName: "Air Fryer XL 5.5L", quantity: 1 }],
      OrderStatus.SHIPPED, PaymentMethod.COD, daysAgo(6));

    await createSampleOrder(customer.id,
      { name: "Ahmed Raza", phone: "03001234567", line1: "House 12, Street 4, Gulberg III", city: "Lahore", province: "Punjab" },
      [{ productName: "SneakPeak Running Shoes", variantName: "Size 9", quantity: 1 }],
      OrderStatus.CONFIRMED, PaymentMethod.COD, daysAgo(2));

    await createSampleOrder(customer2.id,
      { name: "Sara Malik", phone: "03219876543", line1: "Apartment 3B, Clifton Block 5", city: "Karachi", province: "Sindh" },
      [{ productName: "SoundWave Bluetooth Party Speaker", quantity: 1 }, { productName: "GlowLamp Smart LED Strip 5m", quantity: 2 }],
      OrderStatus.PENDING, PaymentMethod.COD, daysAgo(1));
  }

  // ensure wishlist containers exist
  for (const uid of [customer.id, customer2.id, admin.id]) {
    await prisma.wishlist.upsert({ where: { userId: uid }, update: {}, create: { userId: uid } });
    await prisma.cart.upsert({ where: { userId: uid }, update: {}, create: { userId: uid } });
  }

  const counts = {
    users: await prisma.user.count(),
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
    reviews: await prisma.review.count(),
    coupons: await prisma.coupon.count(),
    orders: await prisma.order.count(),
  };
  console.log("Seeded:", counts);
  console.log(`Admin login: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log("Store login: customer@shoppk.pk / Customer@123");
  void addr; void addr2;
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });

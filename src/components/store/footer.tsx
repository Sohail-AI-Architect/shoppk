import Link from "next/link";
import { ShoppingBag, Truck, ShieldCheck, CreditCard, LifeBuoy } from "lucide-react";

const columns = [
  {
    title: "Shop",
    links: [
      { href: "/products", label: "All Products" },
      { href: "/products?sort=newest", label: "New Arrivals" },
      { href: "/account/orders", label: "My Orders" },
      { href: "/wishlist", label: "Wishlist" },
    ],
  },
  {
    title: "Customer Care",
    links: [
      { href: "/account", label: "My Account" },
      { href: "/account/addresses", label: "Delivery Addresses" },
      { href: "/account/orders", label: "Track Orders" },
      { href: "/cart", label: "Cart & Checkout" },
    ],
  },
  {
    title: "ShopPK",
    links: [
      { href: "/products", label: "Browse Marketplace" },
      { href: "/category/electronics", label: "Electronics" },
      { href: "/category/fashion", label: "Fashion" },
      { href: "/category/home-living", label: "Home & Living" },
    ],
  },
];

/** Storefront footer with trust highlights and navigation links. */
export function Footer() {
  return (
    <footer className="mt-16 border-t border-zinc-200 bg-white pb-20 dark:border-zinc-800 dark:bg-zinc-950 md:pb-0">
      <div className="border-b border-zinc-100 dark:border-zinc-800">
        <div className="container-page grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
          <Feature icon={<Truck className="h-5 w-5" />} title="Nationwide Delivery" text="Fast shipping to every city" />
          <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Secure Shopping" text="Safe checkout & returns" />
          <Feature icon={<CreditCard className="h-5 w-5" />} title="Cash on Delivery" text="Pay when your parcel arrives" />
          <Feature icon={<LifeBuoy className="h-5 w-5" />} title="24/7 Support" text="We are here to help" />
        </div>
      </div>

      <div className="container-page grid grid-cols-2 gap-8 py-10 md:grid-cols-5">
        <div className="col-span-2 md:col-span-2">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <span className="text-xl font-extrabold text-zinc-900 dark:text-zinc-50">
              Shop<span className="text-brand-600">PK</span>
            </span>
          </Link>
          <p className="mt-3 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
            Pakistan&apos;s modern online marketplace - millions of products, delivered to your
            doorstep with cash on delivery.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{col.title}</h3>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="text-sm text-zinc-500 hover:text-brand-600 dark:text-zinc-400 dark:hover:text-brand-400">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-zinc-200 py-5 dark:border-zinc-800">
        <div className="container-page flex flex-col items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400 md:flex-row">
          <p>© {new Date().getFullYear()} ShopPK. All rights reserved.</p>
          <p>Cash on Delivery • Stripe (optional) • Built with Next.js</p>
        </div>
      </div>
    </footer>
  );
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-400">
        {icon}
      </span>
      <div>
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">{title}</p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{text}</p>
      </div>
    </div>
  );
}

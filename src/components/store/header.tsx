"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ShoppingBag,
  Heart,
  User,
  LayoutDashboard,
  Menu,
  LogOut,
  ChevronDown,
  Package,
  Moon,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import { SearchBar } from "@/components/store/search-bar";
import { CartBadge } from "@/components/store/cart-drawer";
import { useCartStore } from "@/store/cart";
import { useHydrated } from "@/lib/use-hydrated";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type Category = { id: string; name: string; slug: string };

function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []); // eslint-disable-line react-hooks/set-state-in-effect
  const isDark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${className}`}
    >
      {mounted ? (isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />) : <span className="h-4 w-4" />}
    </button>
  );
}

export function Header({ categories }: { categories: Category[] }) {
  const [userOpen, setUserOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";

  return (
    <header className="sticky top-0 z-40 shadow-sm">
      {/* Announcement strip */}
      <div className="bg-zinc-950 text-center text-xs text-brand-100 py-1.5 px-4">
        Free delivery on orders over&nbsp;<strong>Rs 3,000</strong> &nbsp;·&nbsp; Cash on
        Delivery nationwide
      </div>

      <div className="bg-brand-600">
        <div className="container-page flex h-14 items-center gap-4">
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-brand-600 shadow">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-white">
              Shop<span className="text-white/80">PK</span>
            </span>
          </Link>

          <div className="relative hidden flex-1 md:block">
            <SearchBar className="mx-auto max-w-2xl" />
          </div>

          <nav className="ml-auto flex items-center gap-2 md:gap-4">
            <ThemeToggle />
            <Link href="/wishlist" className="flex flex-col items-center text-zinc-100 hover:text-white">
              <Heart className="h-5 w-5" />
              <span className="hidden text-[11px] lg:block">Wishlist</span>
            </Link>
            <CartBadge />

            <div className="relative">
              <button
                onClick={() => setUserOpen((v) => !v)}
                className="flex items-center gap-1.5 text-zinc-100 hover:text-white"
                aria-expanded={userOpen}
              >
                <User className="h-5 w-5" />
                <span className="hidden max-w-24 truncate text-[13px] lg:block md:text-sm">
                  {isPending ? "Account" : user?.name ?? "Account"}
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 lg:block" />
              </button>
              {userOpen && (
                <UserMenu
                  authed={Boolean(user)}
                  isAdmin={Boolean(isAdmin)}
                  name={user?.name}
                  onClose={() => setUserOpen(false)}
                />
              )}
            </div>
          </nav>
        </div>
      </div>

      {/* Category bar (desktop) */}
      <div className="relative hidden bg-white border-b border-zinc-200 md:block">
        <div className="container-page flex h-11 items-center">
          <div className="relative">
            <button
              onClick={() => setCatOpen((v) => !v)}
              className="flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-1.5 text-sm font-bold text-zinc-800 hover:bg-zinc-200"
              aria-expanded={catOpen}
            >
              <Menu className="h-4 w-4" />
              All Categories
            </button>
            {catOpen && <CategoryDropdown categories={categories} onClose={() => setCatOpen(false)} />}
          </div>
          <nav className="ml-6 flex items-center gap-5 overflow-x-auto scrollbar-none">
            {categories.slice(0, 8).map((c) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                className="whitespace-nowrap text-sm text-zinc-600 hover:text-brand-600"
              >
                {c.name}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}

function UserMenu({
  authed,
  isAdmin,
  name,
  onClose,
}: {
  authed: boolean;
  isAdmin: boolean;
  name?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  async function logout() {
    await authClient.signOut();
    onClose();
    router.push("/");
    router.refresh();
  }
  return (
    <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-zinc-200 bg-white p-2 py-2 shadow-xl animate-fade-up">
      {authed && name && (
        <div className="px-3 py-2 text-xs text-zinc-500">Signed in as {name}</div>
      )}
      {authed && (
        <>
          <MenuLink href="/account" onClick={onClose} icon={<User className="h-4 w-4" />}>
            My Account
          </MenuLink>
          <MenuLink href="/account/orders" onClick={onClose} icon={<Package className="h-4 w-4" />}>
            My Orders
          </MenuLink>
          {isAdmin && (
            <MenuLink href="/admin" onClick={onClose} icon={<LayoutDashboard className="h-4 w-4" />}>
              Admin Dashboard
            </MenuLink>
          )}
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </>
      )}
      {!authed && (
        <>
          <MenuLink href="/login" onClick={onClose} icon={<User className="h-4 w-4" />}>
            Log in
          </MenuLink>
          <MenuLink href="/signup" onClick={onClose} icon={<User className="h-4 w-4" />}>
            Create account
          </MenuLink>
        </>
      )}
    </div>
  );
}

function MenuLink({
  href,
  onClick,
  icon,
  children,
}: {
  href: string;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 hover:text-brand-600"
    >
      {icon}
      {children}
    </Link>
  );
}

function CategoryDropdown({
  categories,
  onClose,
}: {
  categories: Category[];
  onClose: () => void;
}) {
  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onClose} aria-hidden />
      <div className="absolute left-0 top-full z-20 mt-2 grid w-72 gap-0.5 rounded-xl border border-zinc-200 bg-white p-2 shadow-xl animate-fade-up">
        {categories.length === 0 && (
          <p className="px-3 py-2 text-sm text-zinc-400">No categories yet</p>
        )}
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/category/${c.slug}`}
            onClick={onClose}
            onMouseDown={(e) => e.preventDefault()}
            className="rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-brand-50 hover:text-brand-600"
          >
            {c.name}
          </Link>
        ))}
      </div>
    </>
  );
}

export function MobileHeaderSearch() {
  return (
    <div className="relative bg-brand-600 pb-3 md:hidden">
      <div className="container-page">
        <SearchBar />
      </div>
    </div>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const cartLines = useCartStore((s) => s.lines);
  const openCart = useCartStore((s) => s.open);
  const hydrated = useHydrated();
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((r) => r.json())
      .then((cats: Category[]) => {
        if (active) setCategories(cats);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const [sheetOpen, setSheetOpen] = useState(false);
  // Hydration-safe: persisted cart totals only count in after mount.
  const count = hydrated ? cartLines.reduce((s, l) => s + l.quantity, 0) : 0;

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-zinc-200 bg-white md:hidden">
        {[
          { href: "/", label: "Home", icon: ShoppingBag },
          { href: "/wishlist", label: "Wishlist", icon: Heart },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]",
              pathname === href ? "text-brand-600" : "text-zinc-500"
            )}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
        <button
          onClick={openCart}
          className="relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-zinc-500"
        >
          <ShoppingBag className="h-5 w-5" />
          Cart
          {count > 0 && (
            <span className="absolute right-5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
              {count}
            </span>
          )}
        </button>
        <button
          onClick={() => setSheetOpen(true)}
          className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-zinc-500"
        >
          <Menu className="h-5 w-5" />
          More
        </button>
      </nav>

      {sheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheetOpen(false)} />
          <div className="absolute bottom-0 left-0 right-0 max-h-[75vh] overflow-y-auto rounded-t-2xl bg-white p-4">
            <p className="mb-3 text-sm font-bold text-zinc-900">Categories</p>
            <div className="grid grid-cols-2 gap-2">
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/category/${c.slug}`}
                  onClick={() => setSheetOpen(false)}
                  className="rounded-lg border border-zinc-200 px-3 py-2.5 text-sm text-zinc-700"
                >
                  {c.name}
                </Link>
              ))}
            </div>
            <div className="mt-4 border-t border-zinc-100 pt-3">
              {session?.user ? (
                <>
                  <SheetLink href="/account" onClick={() => setSheetOpen(false)}>My Account</SheetLink>
                  <SheetLink href="/account/orders" onClick={() => setSheetOpen(false)}>My Orders</SheetLink>
                  {session.user.role === "ADMIN" && (
                    <SheetLink href="/admin" onClick={() => setSheetOpen(false)}>Admin Dashboard</SheetLink>
                  )}
                </>
              ) : (
                <>
                  <SheetLink href="/login" onClick={() => setSheetOpen(false)}>Log in</SheetLink>
                  <SheetLink href="/signup" onClick={() => setSheetOpen(false)}>Create account</SheetLink>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function SheetLink({ href, children, onClick }: { href: string; children: React.ReactNode; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="block rounded-lg px-3 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50">
      {children}
    </Link>
  );
}

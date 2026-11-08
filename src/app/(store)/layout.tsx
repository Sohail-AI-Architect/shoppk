import { getActiveCategories } from "@/server/queries/products";
import { Header, MobileHeaderSearch } from "@/components/store/header";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const categories = await getActiveCategories().catch(() => []);
  const simple = categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }));

  return (
    <>
      <Header categories={simple} />
      <MobileHeaderSearch />
      <main className="min-h-screen pb-24 md:pb-0">{children}</main>
    </>
  );
}

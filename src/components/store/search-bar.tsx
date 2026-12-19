"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { formatPrice } from "@/lib/money";

type Suggestions = {
  products: { id: string; name: string; slug: string; imageUrl: string | null; price: number }[];
  categories: { name: string; slug: string }[];
};

export function SearchBar({ className }: { className?: string }) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestions | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const router = useRouter();

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const q = query.trim();
    const reqId = ++requestId.current;
    const t = setTimeout(() => {
      if (q.length < 2) {
        setSuggestions(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      void (async () => {
        try {
          const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`);
          const data: Suggestions = await res.json();
          if (reqId !== requestId.current) return; // a newer query resolved first
          setSuggestions(data);
        } catch {
          if (reqId === requestId.current) setSuggestions(null);
        } finally {
          if (reqId === requestId.current) setLoading(false);
        }
      })();
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    setOpen(false);
    router.push(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  }

  return (
    <div ref={containerRef} className={className}>
      <form onSubmit={submit} className="relative flex w-full" role="search">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search in ShopPK..."
          className="h-10 w-full rounded-l-lg border border-zinc-200 border-r-0 bg-white px-4 text-sm placeholder:text-zinc-400 focus:border-brand-400 focus:outline-none"
          aria-label="Search products"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-14 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="flex h-10 w-12 items-center justify-center rounded-r-lg bg-brand-600 text-white hover:bg-brand-700"
          aria-label="Search"
        >
          <Search className="h-4.5 w-4.5" />
        </button>
      </form>

      {open && suggestions && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-11 z-40 mx-auto max-h-96 overflow-y-auto rounded-b-xl border border-zinc-200 bg-white p-2 shadow-2xl animate-fade-up">
          {loading && !suggestions.products.length && !suggestions.categories.length && (
            <p className="px-3 py-4 text-sm text-zinc-400">Searching...</p>
          )}
          {!loading &&
            suggestions.products.length === 0 &&
            suggestions.categories.length === 0 && (
              <p className="px-3 py-4 text-sm text-zinc-400">No results for &quot;{query.trim()}&quot;</p>
            )}
          {suggestions.categories.length > 0 && (
            <div className="mb-1 space-y-0.5 border-b border-zinc-100 pb-1">
              {suggestions.categories.map((c) => (
                <Link
                  key={c.slug}
                  href={`/category/${c.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-brand-600 hover:bg-brand-50"
                >
                  {c.name}
                  <span className="text-xs text-zinc-400">in Categories</span>
                </Link>
              ))}
            </div>
          )}
          <div className="space-y-0.5">
            {suggestions.products.map((p) => (
              <Link
                key={p.id}
                href={`/product/${p.slug}`}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-zinc-50"
              >
                <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-md bg-zinc-100">
                  {p.imageUrl && (
                    <Image src={p.imageUrl} alt={p.name} fill sizes="40px" className="object-cover" />
                  )}
                </div>
                <span className="line-clamp-2-fix flex-1 text-sm text-zinc-700">{p.name}</span>
                <span className="text-sm font-semibold text-zinc-900">{formatPrice(p.price)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


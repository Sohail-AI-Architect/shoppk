"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal, X, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Label, Badge, Separator } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export type FilterState = {
  q?: string;
  category?: string;
  brands: string[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort: string;
};

export function FiltersBar({
  brands,
  priceRange,
  basePath,
}: {
  brands: string[];
  priceRange: { minPrice: number; maxPrice: number };
  basePath: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);

  const currentBrands = (params.get("brands") ?? "").split(",").filter(Boolean);

  function apply(mutate: (p: URLSearchParams) => void) {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    next.delete("page"); // filters reset pagination
    router.push(`${basePath}${next.toString() ? `?${next}` : ""}`);
  }

  function toggleBrand(brand: string) {
    apply((p) => {
      const set = new Set(currentBrands);
      if (set.has(brand)) set.delete(brand);
      else set.add(brand);
      p.set("brands", [...set].join(","));
    });
  }

  function clearAll() {
    router.push(basePath);
  }

  const hasFilters =
    currentBrands.length > 0 ||
    params.get("minPrice") ||
    params.get("maxPrice") ||
    params.get("minRating") ||
    params.get("q");

  return (
    <div>
      {/* Mobile controls */}
      <div className="mb-3 flex items-center gap-2 lg:hidden">
        <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="gap-1.5">
          <SlidersHorizontal className="h-4 w-4" /> Filters
        </Button>
        <SortSelect className="flex-1" onSort={(v) => apply((p) => p.set("sort", v))} current={params.get("sort") ?? "popular"} />
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearAll}>
            <X className="h-4 w-4" /> Clear
          </Button>
        )}
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden w-56 flex-shrink-0 lg:block">
        <div className="sticky top-32 space-y-5 rounded-xl border border-zinc-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900">Filters</h2>
            {hasFilters && (
              <button onClick={clearAll} className="text-xs text-brand-600 hover:underline">
                Clear all
              </button>
            )}
          </div>
          <FilterBody
            brands={brands}
            currentBrands={currentBrands}
            priceRange={priceRange}
            params={params}
            onApply={apply}
            toggleBrand={toggleBrand}
          />
        </div>
      </aside>

      {/* Mobile sheet */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute bottom-0 left-0 right-0 max-h-[80vh] overflow-y-auto rounded-t-2xl bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">Filters</h2>
              <button onClick={() => setOpen(false)} aria-label="Close filters">
                <X className="h-5 w-5" />
              </button>
            </div>
            <FilterBody
              brands={brands}
              currentBrands={currentBrands}
              priceRange={priceRange}
              params={params}
              onApply={(fn) => {
                apply(fn);
                setOpen(false);
              }}
              toggleBrand={toggleBrand}
            />
            <div className="mt-4 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={clearAll}>
                Clear
              </Button>
              <Button className="flex-1" onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterBody({
  brands,
  currentBrands,
  priceRange,
  params,
  onApply,
  toggleBrand,
}: {
  brands: string[];
  currentBrands: string[];
  priceRange: { minPrice: number; maxPrice: number };
  params: URLSearchParams;
  onApply: (mutate: (p: URLSearchParams) => void) => void;
  toggleBrand: (brand: string) => void;
}) {
  const [min, setMin] = useState(params.get("minPrice") ?? "");
  const [max, setMax] = useState(params.get("maxPrice") ?? "");

  return (
    <div className="space-y-5">
      <div>
        <Label>Price range</Label>
        <p className="mb-2 text-xs text-zinc-400">
          Rs {priceRange.minPrice} – Rs {priceRange.maxPrice}
        </p>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            placeholder="Min"
            value={min}
            onChange={(e) => setMin(e.target.value)}
            className="h-9"
          />
          <span className="text-zinc-400">–</span>
          <Input
            type="number"
            placeholder="Max"
            value={max}
            onChange={(e) => setMax(e.target.value)}
            className="h-9"
          />
        </div>
        <Button
          size="sm"
          variant="secondary"
          className="mt-2 w-full"
          onClick={() =>
            onApply((p) => {
              if (min) p.set("minPrice", min);
              else p.delete("minPrice");
              if (max) p.set("maxPrice", max);
              else p.delete("maxPrice");
            })
          }
        >
          Apply price
        </Button>
      </div>

      <Separator />

      <div>
        <Label>Rating</Label>
        <div className="space-y-1">
          {[4, 3, 2, 1].map((rating) => {
            const current = params.get("minRating");
            return (
              <button
                key={rating}
                onClick={() =>
                  onApply((p) => {
                    if (current === String(rating)) p.delete("minRating");
                    else p.set("minRating", String(rating));
                  })
                }
                className={cn(
                  "flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm",
                  current === String(rating) ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-50"
                )}
              >
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      "h-3.5 w-3.5",
                      i < rating ? "fill-amber-400 text-amber-400" : "text-zinc-300"
                    )}
                  />
                ))}
                <span className="ml-1">& up</span>
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      <div>
        <Label>Brand</Label>
        <div className="max-h-48 space-y-1 overflow-y-auto">
          {brands.length === 0 && <p className="text-xs text-zinc-400">No brands available</p>}
          {brands.map((brand) => (
            <label key={brand} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm text-zinc-600 hover:bg-zinc-50">
              <input
                type="checkbox"
                checked={currentBrands.includes(brand)}
                onChange={() => toggleBrand(brand)}
                className="h-4 w-4 rounded border-zinc-300 accent-brand-600"
              />
              {brand}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SortSelect({
  onSort,
  current,
  className,
}: {
  onSort: (value: string) => void;
  current: string;
  className?: string;
}) {
  return (
    <Select
      value={current}
      onChange={(e) => onSort(e.target.value)}
      className={cn("h-9 w-full", className)}
      aria-label="Sort products"
    >
      <option value="popular">Most popular</option>
      <option value="newest">Newest arrivals</option>
      <option value="price-asc">Price: low to high</option>
      <option value="price-desc">Price: high to low</option>
      <option value="rating">Top rated</option>
    </Select>
  );
}

export function DesktopSort({ basePath }: { basePath: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const current = params.get("sort") ?? "popular";

  function pick(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === "popular") next.delete("sort");
    else next.set("sort", value);
    next.delete("page");
    router.push(`${basePath}${next.toString() ? `?${next}` : ""}`);
  }

  return <SortSelect current={current} onSort={pick} className="w-52" />;
}

export function ActiveFilterBadges({
  currentBrands,
  clearBrand,
}: {
  currentBrands: string[];
  clearBrand: (brand: string) => void;
}) {
  if (currentBrands.length === 0) return null;
  return (
    <div className="mb-3 flex flex-wrap gap-1.5">
      {currentBrands.map((b) => (
        <Badge key={b} tone="brand" className="cursor-pointer">
          {b} <X className="h-3 w-3" onClick={() => clearBrand(b)} />
        </Badge>
      ))}
    </div>
  );
}

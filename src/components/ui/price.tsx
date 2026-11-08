import { formatPrice, discountPercent, toNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Star, StarHalf } from "lucide-react";

type PriceProps = {
  price: number;
  comparePrice?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
};

export function Price({ price, comparePrice, size = "md", className }: PriceProps) {
  const sizes = {
    sm: "text-sm",
    md: "text-lg",
    lg: "text-2xl",
  };
  return (
    <div className={cn("flex items-baseline gap-2", className)}>
      <span className={cn("font-bold text-zinc-900", sizes[size])}>{formatPrice(price)}</span>
      {comparePrice && comparePrice > price && (
        <>
          <span className="text-xs text-zinc-400 line-through">{formatPrice(comparePrice)}</span>
          <span className="text-xs font-semibold text-emerald-600">
            -{discountPercent(price, comparePrice)}%
          </span>
        </>
      )}
    </div>
  );
}

export function Rating({ value, count, size = "sm" }: { value: number; count?: number; size?: "sm" | "md" }) {
  const stars = size === "sm" ? "h-3.5 w-3.5" : "h-4.5 w-4.5";
  return (
    <span className={cn("flex items-center gap-0.5", size === "md" && "gap-1")}>
      {[1, 2, 3, 4, 5].map((i) => {
        if (value >= i - 0.25)
          return <Star key={i} className={cn(stars, "fill-amber-400 text-amber-400")} />;
        if (value >= i - 0.75)
          return (
            <span key={i} className="relative">
              <Star className={cn(stars, "text-zinc-300")} />
              <StarHalf className={cn(stars, "absolute inset-0 fill-amber-400 text-amber-400")} />
            </span>
          );
        return <Star key={i} className={cn(stars, "text-zinc-300")} />;
      })}
      {count !== undefined && <span className="text-xs text-zinc-500">({count})</span>}
    </span>
  );
}

export { toNumber };

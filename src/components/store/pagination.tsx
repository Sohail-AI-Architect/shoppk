"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

export function Pagination({ page, totalPages, basePath }: { page: number; totalPages: number; basePath: string }) {
  const params = useSearchParams();

  if (totalPages <= 1) return null;

  function hrefFor(p: number) {
    const next = new URLSearchParams(params.toString());
    next.set("page", String(p));
    return `${basePath}?${next.toString()}`;
  }

  const pages: (number | "…")[] = [];
  const push = (v: number | "…") => pages.push(v);
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) push(i);
  } else {
    push(1);
    if (page > 3) push("…");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) push(i);
    if (page < totalPages - 2) push("…");
    push(totalPages);
  }

  return (
    <nav className="mt-6 flex items-center justify-center gap-1" aria-label="Pagination">
      <PageLink navigateTo={page > 1 ? hrefFor(page - 1) : null} className="px-2" aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </PageLink>
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`dots-${i}`} className="px-2 text-sm text-zinc-400">
            …
          </span>
        ) : (
          <PageLink key={p} navigateTo={p === page ? null : hrefFor(p)} active={p === page}>
            {p}
          </PageLink>
        )
      )}
      <PageLink navigateTo={page < totalPages ? hrefFor(page + 1) : null} className="px-2" aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </PageLink>
    </nav>
  );
}

function PageLink({
  navigateTo,
  active,
  className,
  children,
  ...rest
}: {
  navigateTo: string | null;
  active?: boolean;
  className?: string;
  children: React.ReactNode;
} & Record<string, unknown>) {
  if (!navigateTo) {
    return (
      <span
        className={cn(
          "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm",
          active ? "bg-brand-600 font-bold text-white" : "bg-white text-zinc-400 border border-zinc-200",
          className
        )}
      >
        {children}
      </span>
    );
  }
  return (
    <Link
      href={navigateTo}
      className={cn(
        "flex h-9 min-w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white px-2 text-sm text-zinc-700 hover:border-brand-400 hover:text-brand-600",
        className
      )}
      {...rest}
    >
      {children}
    </Link>
  );
}

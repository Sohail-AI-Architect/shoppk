import type { Metadata } from "next";

// Cart is a client page, so it can't export metadata itself. It renders a
// per-visitor, mostly-empty-on-first-load view — keep it out of search indexes.
export const metadata: Metadata = {
  title: "Shopping Cart",
  robots: { index: false, follow: false },
};

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children;
}

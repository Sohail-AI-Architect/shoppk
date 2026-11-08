"use client";

import { CartDrawer } from "@/components/store/cart-drawer";
import { Toaster } from "@/components/ui/dialog";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <CartDrawer />
      <Toaster />
    </>
  );
}

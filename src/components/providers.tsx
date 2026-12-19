"use client";

import { ThemeProvider } from "next-themes";
import { CartDrawer } from "@/components/store/cart-drawer";
import { Toaster } from "@/components/ui/dialog";

/** App-level client providers (theme, cart drawer, toasts). */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {children}
      <CartDrawer />
      <Toaster />
    </ThemeProvider>
  );
}

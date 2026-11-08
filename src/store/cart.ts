"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type CartLine = {
  productId: string;
  slug: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  price: number;
  imageUrl: string | null;
  maxStock: number;
  quantity: number;
};

type CartStore = {
  lines: CartLine[];
  isOpen: boolean;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (productId: string, variantId: string | null) => void;
  setQuantity: (productId: string, variantId: string | null, quantity: number) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
};

function sameLine(a: CartLine, productId: string, variantId: string | null) {
  return a.productId === productId && (a.variantId ?? null) === (variantId ?? null);
}

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      lines: [],
      isOpen: false,
      add: (line, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((l) => sameLine(l, line.productId, line.variantId));
          if (existing) {
            return {
              isOpen: true,
              lines: state.lines.map((l) =>
                sameLine(l, line.productId, line.variantId)
                  ? { ...l, quantity: Math.min(l.quantity + quantity, Math.max(1, line.maxStock), 10) }
                  : l
              ),
            };
          }
          return {
            isOpen: true,
            lines: [
              ...state.lines,
              { ...line, quantity: Math.min(Math.max(1, quantity), Math.max(1, line.maxStock), 10) },
            ],
          };
        }),
      remove: (productId, variantId) =>
        set((state) => ({ lines: state.lines.filter((l) => !sameLine(l, productId, variantId)) })),
      setQuantity: (productId, variantId, quantity) =>
        set((state) => ({
          lines: state.lines
            .map((l) =>
              sameLine(l, productId, variantId)
                ? {
                    ...l,
                    quantity: Math.max(0, Math.min(quantity, Math.max(1, l.maxStock), 10)),
                  }
                : l
            )
            .filter((l) => l.quantity > 0),
        })),
      clear: () => set({ lines: [] }),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
    }),
    { name: "shoppk-cart", storage: createJSONStorage(() => localStorage) ,
      // Persist only the cart lines. UI state (isOpen) must never rehydrate —
      // a drawer left open when the tab closed would otherwise re-open on the
      // client's first render while the server rendered it closed.
      partialize: (state) => ({ lines: state.lines } as unknown as CartStore)
    }
  )
);

export function cartSubtotal(lines: CartLine[]) {
  return lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
}

export function cartCount(lines: CartLine[]) {
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}

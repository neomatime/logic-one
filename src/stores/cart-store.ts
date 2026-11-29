"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine } from "@/types/explore";

/** Demo cart kept on this device. Contains only product ids and quantities. */
interface CartState {
  lines: CartLine[];
  add: (line: CartLine) => void;
  setQuantity: (productId: string, variantId: string, quantity: number) => void;
  remove: (productId: string, variantId: string) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (line) =>
        set((s) => {
          const existing = s.lines.find((l) => l.productId === line.productId && l.variantId === line.variantId);
          return {
            lines: existing
              ? s.lines.map((l) => (l === existing ? { ...l, quantity: l.quantity + line.quantity } : l))
              : [...s.lines, line],
          };
        }),
      setQuantity: (productId, variantId, quantity) =>
        set((s) => ({ lines: s.lines.map((l) => (l.productId === productId && l.variantId === variantId ? { ...l, quantity: Math.max(1, quantity) } : l)) })),
      remove: (productId, variantId) => set((s) => ({ lines: s.lines.filter((l) => !(l.productId === productId && l.variantId === variantId)) })),
      clear: () => set({ lines: [] }),
    }),
    { name: "logic-one:demo-cart", storage: createJSONStorage(() => localStorage) },
  ),
);

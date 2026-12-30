import { createContext } from "react";
import type { CartResponse } from "../types/api";

export interface CartContextValue {
  itemCount: number;
  syncFromCart: (cart: CartResponse) => void;
  refreshCartCount: () => Promise<void>;
  resetCartCount: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);

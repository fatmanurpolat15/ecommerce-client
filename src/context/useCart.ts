import { useContext } from "react";
import { CartContext } from "./cartContextValue";
import type { CartContextValue } from "./cartContextValue";

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }
  return context;
}

export type { CartContextValue } from "./cartContextValue";

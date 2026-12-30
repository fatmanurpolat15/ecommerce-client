import type { ApiError } from "../api/axiosInstance";
import type { CartItem, CartResponse } from "../types/api";

export const MAX_CART_ITEM_QUANTITY = 10;

export type CartItemIssue = "INACTIVE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | null;

export function getCartItemIssue(item: CartItem): CartItemIssue {
  if (!item.active) {
    return "INACTIVE";
  }
  if (item.availableQuantity <= 0) {
    return "OUT_OF_STOCK";
  }
  if (item.quantity > item.availableQuantity) {
    return "INSUFFICIENT_STOCK";
  }
  return null;
}

export function getCartItemsList(cart: CartResponse | null): CartItem[] {
  return cart ? Object.values(cart.items) : [];
}

export function getCartBlockingIssues(items: CartItem[]): CartItem[] {
  return items.filter((item) => getCartItemIssue(item) !== null);
}

export function canDecrementItem(item: CartItem): boolean {
  return item.active && item.availableQuantity > 0 && item.quantity > 1;
}

export function canIncrementItem(item: CartItem): boolean {
  return (
    item.active &&
    item.availableQuantity > 0 &&
    item.quantity < Math.min(MAX_CART_ITEM_QUANTITY, item.availableQuantity)
  );
}

export function getDecrementTarget(item: CartItem): number {
  return Math.max(1, Math.min(item.quantity - 1, item.availableQuantity));
}

export function shouldResyncAfterCartError(error: ApiError): boolean {
  return (
    error.code === "BAD_REQUEST" ||
    error.code === "NOT_FOUND" ||
    error.code === "CONFLICT" ||
    error.status === 400 ||
    error.status === 404 ||
    error.status === 409
  );
}

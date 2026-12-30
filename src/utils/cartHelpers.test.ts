import { describe, expect, it } from "vitest";
import type { ApiError } from "../api/axiosInstance";
import type { CartItem, CartResponse } from "../types/api";
import {
  MAX_CART_ITEM_QUANTITY,
  canDecrementItem,
  canIncrementItem,
  getCartBlockingIssues,
  getCartItemIssue,
  getCartItemsList,
  getDecrementTarget,
  shouldResyncAfterCartError,
} from "./cartHelpers";

function makeCartItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    productId: 1,
    name: "MacBook Pro 14",
    price: 59999.99,
    quantity: 2,
    lineTotal: 119999.98,
    imageUrl: "https://cdn.example.com/macbook.jpg",
    categoryName: "Bilgisayar",
    currency: "TRY",
    availableQuantity: 5,
    active: true,
    ...overrides,
  };
}

describe("cartHelpers", () => {
  describe("getCartItemIssue priority (FR-015)", () => {
    it("prioritizes INACTIVE over OUT_OF_STOCK and INSUFFICIENT_STOCK", () => {
      expect(
        getCartItemIssue(
          makeCartItem({ active: false, availableQuantity: 0, quantity: 5 }),
        ),
      ).toBe("INACTIVE");

      expect(
        getCartItemIssue(
          makeCartItem({ active: false, availableQuantity: 2, quantity: 5 }),
        ),
      ).toBe("INACTIVE");

      expect(
        getCartItemIssue(
          makeCartItem({ active: false, availableQuantity: 10, quantity: 1 }),
        ),
      ).toBe("INACTIVE");
    });

    it("returns OUT_OF_STOCK over INSUFFICIENT_STOCK when active and availableQuantity <= 0", () => {
      expect(
        getCartItemIssue(
          makeCartItem({ active: true, availableQuantity: 0, quantity: 3 }),
        ),
      ).toBe("OUT_OF_STOCK");

      expect(
        getCartItemIssue(
          makeCartItem({ active: true, availableQuantity: -1, quantity: 1 }),
        ),
      ).toBe("OUT_OF_STOCK");
    });

    it("returns INSUFFICIENT_STOCK when active, availableQuantity > 0, and quantity > availableQuantity", () => {
      expect(
        getCartItemIssue(
          makeCartItem({ active: true, availableQuantity: 3, quantity: 5 }),
        ),
      ).toBe("INSUFFICIENT_STOCK");
    });

    it("returns null when active and quantity is within available stock", () => {
      expect(
        getCartItemIssue(
          makeCartItem({ active: true, availableQuantity: 5, quantity: 5 }),
        ),
      ).toBeNull();

      expect(
        getCartItemIssue(
          makeCartItem({ active: true, availableQuantity: 5, quantity: 1 }),
        ),
      ).toBeNull();
    });
  });

  describe("canDecrementItem and canIncrementItem (FR-008, FR-015)", () => {
    it("disables decrement when quantity === 1, inactive, or out of stock", () => {
      expect(canDecrementItem(makeCartItem({ quantity: 1, availableQuantity: 5 }))).toBe(false);
      expect(canDecrementItem(makeCartItem({ quantity: 2, availableQuantity: 5, active: false }))).toBe(false);
      expect(canDecrementItem(makeCartItem({ quantity: 2, availableQuantity: 0, active: true }))).toBe(false);
    });

    it("enables decrement for active in-stock items with quantity > 1 (including insufficient stock)", () => {
      expect(canDecrementItem(makeCartItem({ quantity: 2, availableQuantity: 5 }))).toBe(true);
      expect(canDecrementItem(makeCartItem({ quantity: 5, availableQuantity: 3 }))).toBe(true);
    });

    it("enforces increment ceiling of min(MAX_CART_ITEM_QUANTITY=10, availableQuantity)", () => {
      expect(MAX_CART_ITEM_QUANTITY).toBe(10);

      // Within both limits
      expect(canIncrementItem(makeCartItem({ quantity: 1, availableQuantity: 5 }))).toBe(true);
      expect(canIncrementItem(makeCartItem({ quantity: 9, availableQuantity: 25 }))).toBe(true);

      // Reached stock limit (< 10)
      expect(canIncrementItem(makeCartItem({ quantity: 5, availableQuantity: 5 }))).toBe(false);
      // Exceeds stock limit
      expect(canIncrementItem(makeCartItem({ quantity: 5, availableQuantity: 3 }))).toBe(false);
      // Reached max quantity limit (10) even when stock > 10
      expect(canIncrementItem(makeCartItem({ quantity: 10, availableQuantity: 25 }))).toBe(false);
      // Inactive or out of stock
      expect(canIncrementItem(makeCartItem({ quantity: 1, availableQuantity: 5, active: false }))).toBe(false);
      expect(canIncrementItem(makeCartItem({ quantity: 1, availableQuantity: 0, active: true }))).toBe(false);
    });
  });

  describe("getDecrementTarget clamping (FR-010)", () => {
    it("clamps directly to availableQuantity when quantity exceeds stock (qty=5, stock=3 -> 3)", () => {
      expect(getDecrementTarget(makeCartItem({ quantity: 5, availableQuantity: 3 }))).toBe(3);
      expect(getDecrementTarget(makeCartItem({ quantity: 8, availableQuantity: 1 }))).toBe(1);
    });

    it("decrements normally by 1 when within stock (qty=2, stock=5 -> 1; qty=4, stock=5 -> 3)", () => {
      expect(getDecrementTarget(makeCartItem({ quantity: 2, availableQuantity: 5 }))).toBe(1);
      expect(getDecrementTarget(makeCartItem({ quantity: 4, availableQuantity: 5 }))).toBe(3);
    });

    it("never returns less than 1 (qty=1, stock=5 -> 1; qty=2, stock=0 -> 1)", () => {
      expect(getDecrementTarget(makeCartItem({ quantity: 1, availableQuantity: 5 }))).toBe(1);
      expect(getDecrementTarget(makeCartItem({ quantity: 2, availableQuantity: 0 }))).toBe(1);
    });
  });

  describe("getCartItemsList and getCartBlockingIssues (FR-006, FR-015, SC-004)", () => {
    it("returns empty array for null or empty cart and preserves item list for populated cart", () => {
      expect(getCartItemsList(null)).toEqual([]);

      const emptyCart: CartResponse = {
        items: {},
        subtotal: 0,
        totalPrice: 0,
        currency: "TRY",
        totalItemCount: 0,
      };
      expect(getCartItemsList(emptyCart)).toEqual([]);

      const itemA = makeCartItem({ productId: 1, name: "Item A" });
      const itemB = makeCartItem({ productId: 2, name: "Item B" });
      const populatedCart: CartResponse = {
        items: { "1": itemA, "2": itemB },
        subtotal: 100,
        totalPrice: 100,
        currency: "TRY",
        totalItemCount: 4,
      };
      expect(getCartItemsList(populatedCart)).toEqual([itemA, itemB]);
    });

    it("filters only items with blocking issues (INACTIVE, OUT_OF_STOCK, INSUFFICIENT_STOCK)", () => {
      const valid = makeCartItem({ productId: 1, active: true, availableQuantity: 5, quantity: 2 });
      const inactive = makeCartItem({ productId: 2, active: false, availableQuantity: 5, quantity: 1 });
      const oos = makeCartItem({ productId: 3, active: true, availableQuantity: 0, quantity: 1 });
      const insufficient = makeCartItem({ productId: 4, active: true, availableQuantity: 2, quantity: 4 });

      expect(getCartBlockingIssues([valid])).toEqual([]);
      expect(getCartBlockingIssues([valid, inactive, oos, insufficient])).toEqual([
        inactive,
        oos,
        insufficient,
      ]);
    });
  });

  describe("shouldResyncAfterCartError (FR-014)", () => {
    it.each<ApiError>([
      { code: "BAD_REQUEST", status: 400, message: "Insufficient stock" },
      { code: "NOT_FOUND", status: 404, message: "Product not found in cart" },
      { code: "CONFLICT", status: 409, message: "Conflict" },
      { code: "UNKNOWN_ERROR", status: 400, message: "400 status fallback" },
      { code: "UNKNOWN_ERROR", status: 404, message: "404 status fallback" },
      { code: "UNKNOWN_ERROR", status: 409, message: "409 status fallback" },
    ])("returns true for recoverable sync errors ($code / $status)", (error) => {
      expect(shouldResyncAfterCartError(error)).toBe(true);
    });

    it.each<ApiError>([
      { code: "SERVER_ERROR", status: 500, message: "Internal Server Error" },
      { code: "NETWORK_ERROR", message: "Network error" },
      { code: "UNAUTHORIZED", status: 401, message: "Unauthorized" },
      { code: "FORBIDDEN", status: 403, message: "Forbidden" },
      { code: "UNKNOWN_ERROR", message: "Unknown error" },
    ])("returns false for non-resync errors ($code / $status)", (error) => {
      expect(shouldResyncAfterCartError(error)).toBe(false);
    });
  });
});

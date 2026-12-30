import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CartResponse } from "../types/api";
import api from "./axiosInstance";
import {
  addCartItem,
  getCart,
  removeCartItem,
  updateCartItemQuantity,
} from "./cartApi";

vi.mock("./axiosInstance", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./axiosInstance")>();
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

const SAMPLE_CART: CartResponse = {
  items: {
    "1": {
      productId: 1,
      name: "MacBook Pro 14",
      price: 59999.99,
      quantity: 2,
      lineTotal: 119999.98,
      imageUrl: "https://cdn.example.com/macbook-pro-14.jpg",
      categoryName: "Bilgisayar",
      currency: "TRY",
      availableQuantity: 5,
      active: true,
    },
  },
  subtotal: 119999.98,
  totalPrice: 119999.98,
  currency: "TRY",
  totalItemCount: 2,
};

describe("cartApi (FR-002, FR-009, FR-010, FR-013, SC-001)", () => {
  const mockedGet = vi.mocked(api.get);
  const mockedPost = vi.mocked(api.post);
  const mockedPut = vi.mocked(api.put);
  const mockedDelete = vi.mocked(api.delete);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getCart forwards AbortSignal to GET /cart and returns CartResponse", async () => {
    const controller = new AbortController();
    mockedGet.mockResolvedValueOnce({ data: SAMPLE_CART });

    const result = await getCart(controller.signal);

    expect(result).toEqual(SAMPLE_CART);
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(mockedGet).toHaveBeenCalledWith("/cart", { signal: controller.signal });
  });

  it("getCart works when AbortSignal is omitted", async () => {
    mockedGet.mockResolvedValueOnce({ data: SAMPLE_CART });

    const result = await getCart();

    expect(result).toEqual(SAMPLE_CART);
    expect(mockedGet).toHaveBeenCalledWith("/cart", { signal: undefined });
  });

  it("addCartItem calls POST /cart/items without signal and returns updated CartResponse", async () => {
    mockedPost.mockResolvedValueOnce({ data: SAMPLE_CART });

    const result = await addCartItem({ productId: 1, quantity: 2 });

    expect(result).toEqual(SAMPLE_CART);
    expect(mockedPost).toHaveBeenCalledTimes(1);
    expect(mockedPost).toHaveBeenCalledWith("/cart/items", {
      productId: 1,
      quantity: 2,
    });
    expect(mockedPost.mock.calls[0]).toHaveLength(2);
  });

  it("updateCartItemQuantity calls PUT /cart/items/{id} with query param quantity and returns CartResponse", async () => {
    const updatedCart: CartResponse = {
      ...SAMPLE_CART,
      items: {
        "1": {
          ...SAMPLE_CART.items["1"],
          quantity: 3,
          lineTotal: 179999.97,
        },
      },
      subtotal: 179999.97,
      totalPrice: 179999.97,
      totalItemCount: 3,
    };
    mockedPut.mockResolvedValueOnce({ data: updatedCart });

    const result = await updateCartItemQuantity(1, 3);

    expect(result).toEqual(updatedCart);
    expect(mockedPut).toHaveBeenCalledTimes(1);
    expect(mockedPut).toHaveBeenCalledWith("/cart/items/1", null, {
      params: { quantity: 3 },
    });
  });

  it("removeCartItem calls DELETE /cart/items/{id} and resolves void", async () => {
    mockedDelete.mockResolvedValueOnce({ data: undefined });

    const result = await removeCartItem(42);

    expect(result).toBeUndefined();
    expect(mockedDelete).toHaveBeenCalledTimes(1);
    expect(mockedDelete).toHaveBeenCalledWith("/cart/items/42");
  });
});

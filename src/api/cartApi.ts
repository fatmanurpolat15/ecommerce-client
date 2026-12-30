import api from "./axiosInstance";
import type { AddToCartRequest, CartResponse } from "../types/api";

export async function getCart(signal?: AbortSignal): Promise<CartResponse> {
  const response = await api.get<CartResponse>("/cart", { signal });
  return response.data;
}

export async function addCartItem(payload: AddToCartRequest): Promise<CartResponse> {
  const response = await api.post<CartResponse>("/cart/items", {
    productId: payload.productId,
    quantity: payload.quantity,
  });
  return response.data;
}

export async function updateCartItemQuantity(
  productId: number,
  quantity: number,
): Promise<CartResponse> {
  const response = await api.put<CartResponse>(`/cart/items/${productId}`, null, {
    params: { quantity },
  });
  return response.data;
}

export async function removeCartItem(productId: number): Promise<void> {
  await api.delete<void>(`/cart/items/${productId}`);
}

import api from "./axiosInstance";
import type { AddToCartRequest } from "../types/api";

export async function addCartItem(payload: AddToCartRequest): Promise<void> {
  await api.post<void>("/cart/items", {
    productId: payload.productId,
    quantity: payload.quantity,
  });
}

import api from "./axiosInstance";
import type { Product } from "../types/api";

export async function getProductById(
  id: number,
  signal?: AbortSignal,
): Promise<Product> {
  const response = await api.get<Product>(`/products/${id}`, { signal });
  return response.data;
}

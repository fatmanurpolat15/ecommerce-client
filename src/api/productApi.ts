import api from "./axiosInstance";
import type { Page, Product, ProductQueryParams } from "../types/api";

export async function getProducts(
  params: ProductQueryParams,
  signal?: AbortSignal,
): Promise<Page<Product>> {
  const searchParams = new URLSearchParams();

  const trimmedQuery = params.q?.trim();
  if (trimmedQuery) {
    searchParams.append("q", trimmedQuery);
  }

  if (params.categoryIds && params.categoryIds.length > 0) {
    for (const id of params.categoryIds) {
      if (Number.isInteger(id) && id > 0) {
        searchParams.append("categoryIds", String(id));
      }
    }
  }

  if (
    typeof params.minPrice === "number" &&
    Number.isFinite(params.minPrice) &&
    params.minPrice >= 0
  ) {
    searchParams.append("minPrice", String(params.minPrice));
  }

  if (
    typeof params.maxPrice === "number" &&
    Number.isFinite(params.maxPrice) &&
    params.maxPrice >= 0
  ) {
    searchParams.append("maxPrice", String(params.maxPrice));
  }

  searchParams.append("page", String(Math.max(0, Math.trunc(params.page))));
  searchParams.append("size", String(params.size));

  const response = await api.get<Page<Product>>("/products", {
    params: searchParams,
    signal,
  });
  return response.data;
}

export async function getProductById(
  id: number,
  signal?: AbortSignal,
): Promise<Product> {
  const response = await api.get<Product>(`/products/${id}`, { signal });
  return response.data;
}

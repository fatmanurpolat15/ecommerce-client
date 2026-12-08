import api from "./axiosInstance";
import type { Category, Page } from "../types/api";
import { extractItems } from "../utils/productFilters";

export async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  const response = await api.get<Category[] | Page<Category>>("/categories", {
    signal,
  });
  return extractItems(response.data);
}

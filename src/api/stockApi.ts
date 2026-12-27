import axios from "axios";
import api, { toApiError } from "./axiosInstance";
import type { StockResponse } from "../types/api";

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted || axios.isCancel(error)) {
    return true;
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

export async function getStockByProductId(
  productId: number,
  signal?: AbortSignal,
): Promise<StockResponse> {
  try {
    const response = await api.get<StockResponse>(`/stocks/${productId}`, { signal });
    return response.data;
  } catch (error: unknown) {
    if (isAbortError(error, signal)) {
      throw error;
    }
    if (toApiError(error).status === 404) {
      return {
        id: null,
        productId,
        availableQuantity: 0,
        reservedQuantity: 0,
      };
    }
    throw error;
  }
}

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toApiError } from "../api/axiosInstance";
import type { ApiError } from "../api/axiosInstance";
import { getProductById } from "../api/productApi";
import { getStockByProductId } from "../api/stockApi";
import type { Product, StockResponse } from "../types/api";

const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/;

export interface UseProductDetailResult {
  product: Product | null;
  stock: StockResponse | null;
  loading: boolean;
  notFound: boolean;
  error: ApiError | null;
  retry: () => void;
}

interface FetchState {
  requestKey: string;
  product: Product | null;
  stock: StockResponse | null;
  notFound: boolean;
  error: ApiError | null;
}

function parseProductId(idParam: string | undefined): number | null {
  if (!idParam || !POSITIVE_INTEGER_PATTERN.test(idParam)) {
    return null;
  }
  const parsed = Number(idParam);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function isAbortError(error: unknown, signal: AbortSignal): boolean {
  if (signal.aborted || axios.isCancel(error)) {
    return true;
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

export function useProductDetail(idParam: string | undefined): UseProductDetailResult {
  const validId = parseProductId(idParam);
  const [attempt, setAttempt] = useState(0);
  const requestKey = validId !== null ? `${validId}:${attempt}` : "";

  const [state, setState] = useState<FetchState | null>(null);

  useEffect(() => {
    if (validId === null) {
      return;
    }

    const controller = new AbortController();
    const currentKey = `${validId}:${attempt}`;

    Promise.all([
      getProductById(validId, controller.signal),
      getStockByProductId(validId, controller.signal),
    ])
      .then(([productData, stockData]) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({
          requestKey: currentKey,
          product: productData,
          stock: stockData,
          notFound: false,
          error: null,
        });
      })
      .catch((caught: unknown) => {
        if (isAbortError(caught, controller.signal)) {
          return;
        }
        const apiError = toApiError(caught);
        if (apiError.status === 404) {
          setState({
            requestKey: currentKey,
            product: null,
            stock: null,
            notFound: true,
            error: null,
          });
          return;
        }
        setState({
          requestKey: currentKey,
          product: null,
          stock: null,
          notFound: false,
          error: apiError,
        });
      });

    return () => controller.abort();
  }, [validId, attempt]);

  const retry = useCallback(() => {
    setAttempt((prev) => prev + 1);
  }, []);

  if (validId === null) {
    return {
      product: null,
      stock: null,
      loading: false,
      notFound: true,
      error: null,
      retry,
    };
  }

  const isSettledForCurrentRequest = state !== null && state.requestKey === requestKey;

  if (!isSettledForCurrentRequest) {
    return {
      product: null,
      stock: null,
      loading: true,
      notFound: false,
      error: null,
      retry,
    };
  }

  return {
    product: state.product,
    stock: state.stock,
    loading: false,
    notFound: state.notFound,
    error: state.error,
    retry,
  };
}

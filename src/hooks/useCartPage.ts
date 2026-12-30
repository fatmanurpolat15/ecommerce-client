import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { apiErrorMessage } from "../api/apiErrorMessage";
import { toApiError } from "../api/axiosInstance";
import type { ApiError } from "../api/axiosInstance";
import { getCart, removeCartItem, updateCartItemQuantity } from "../api/cartApi";
import { useCart } from "../context/useCart";
import type { CartItem, CartResponse } from "../types/api";
import { shouldResyncAfterCartError } from "../utils/cartHelpers";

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

interface CartFetchState {
  attempt: number;
  cart: CartResponse | null;
  error: ApiError | null;
}

export interface UseCartPageResult {
  cart: CartResponse | null;
  loading: boolean;
  error: ApiError | null;
  mutatingProductIds: ReadonlySet<number>;
  isAnyMutating: boolean;
  pendingRemovalItem: CartItem | null;
  isConfirmingRemoval: boolean;
  retry: () => void;
  updateQuantity: (productId: number, nextQuantity: number) => Promise<void>;
  removeItem: (productId: number, productName: string) => Promise<void>;
  openRemoveDialog: (item: CartItem) => void;
  closeRemoveDialog: () => void;
  confirmRemove: () => Promise<void>;
}

export function useCartPage(): UseCartPageResult {
  const { t } = useTranslation();
  const { syncFromCart } = useCart();

  const [attempt, setAttempt] = useState(0);
  const [fetchState, setFetchState] = useState<CartFetchState | null>(null);
  const [mutatingProductIds, setMutatingProductIds] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const [pendingRemovalItem, setPendingRemovalItem] = useState<CartItem | null>(null);

  const attemptRef = useRef(attempt);
  const isMountedRef = useRef(true);
  const mutatingRef = useRef<Set<number>>(new Set());
  const responseVersionRef = useRef(0);
  const appliedVersionRef = useRef(0);

  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const requestVersion = ++responseVersionRef.current;

    getCart(controller.signal)
      .then((data) => {
        if (controller.signal.aborted || requestVersion < appliedVersionRef.current) {
          return;
        }
        appliedVersionRef.current = requestVersion;
        setFetchState({ attempt, cart: data, error: null });
        syncFromCart(data);
      })
      .catch((caught: unknown) => {
        if (
          isAbortError(caught, controller.signal) ||
          requestVersion < appliedVersionRef.current
        ) {
          return;
        }
        appliedVersionRef.current = requestVersion;
        setFetchState({ attempt, cart: null, error: toApiError(caught) });
      });

    return () => {
      controller.abort();
    };
  }, [attempt, syncFromCart]);

  const applyCartSnapshot = useCallback(
    (version: number, nextCart: CartResponse) => {
      if (version < appliedVersionRef.current) {
        return;
      }
      appliedVersionRef.current = version;
      syncFromCart(nextCart);
      if (isMountedRef.current) {
        setFetchState((prev) => ({
          attempt: prev?.attempt ?? attemptRef.current,
          cart: nextCart,
          error: null,
        }));
      }
    },
    [syncFromCart],
  );

  const lockProduct = useCallback((productId: number): boolean => {
    if (mutatingRef.current.has(productId)) {
      return false;
    }
    mutatingRef.current.add(productId);
    if (isMountedRef.current) {
      setMutatingProductIds(new Set(mutatingRef.current));
    }
    return true;
  }, []);

  const unlockProduct = useCallback((productId: number) => {
    mutatingRef.current.delete(productId);
    if (isMountedRef.current) {
      setMutatingProductIds(new Set(mutatingRef.current));
    }
  }, []);

  const resyncCart = useCallback(async () => {
    const requestVersion = ++responseVersionRef.current;
    try {
      const latest = await getCart();
      applyCartSnapshot(requestVersion, latest);
    } catch (resyncError: unknown) {
      toast.error(apiErrorMessage(resyncError, t));
    }
  }, [applyCartSnapshot, t]);

  const retry = useCallback(() => {
    setAttempt((prev) => prev + 1);
  }, []);

  const updateQuantity = useCallback(
    async (productId: number, nextQuantity: number) => {
      if (!lockProduct(productId)) {
        return;
      }

      const requestVersion = ++responseVersionRef.current;
      try {
        const updated = await updateCartItemQuantity(productId, nextQuantity);
        applyCartSnapshot(requestVersion, updated);
      } catch (caught: unknown) {
        toast.error(apiErrorMessage(caught, t));
        if (shouldResyncAfterCartError(toApiError(caught))) {
          await resyncCart();
        }
      } finally {
        unlockProduct(productId);
      }
    },
    [lockProduct, unlockProduct, applyCartSnapshot, resyncCart, t],
  );

  const removeItem = useCallback(
    async (productId: number, productName: string) => {
      if (!lockProduct(productId)) {
        return;
      }

      try {
        await removeCartItem(productId);
        await resyncCart();
        toast.success(t("cartPage.itemRemoved", { name: productName }));
      } catch (caught: unknown) {
        toast.error(apiErrorMessage(caught, t));
        if (shouldResyncAfterCartError(toApiError(caught))) {
          await resyncCart();
        }
      } finally {
        unlockProduct(productId);
        if (isMountedRef.current) {
          setPendingRemovalItem((current) =>
            current?.productId === productId ? null : current,
          );
        }
      }
    },
    [lockProduct, unlockProduct, resyncCart, t],
  );

  const openRemoveDialog = useCallback((item: CartItem) => {
    if (mutatingRef.current.has(item.productId)) {
      return;
    }
    setPendingRemovalItem(item);
  }, []);

  const closeRemoveDialog = useCallback(() => {
    setPendingRemovalItem((current) => {
      if (current && mutatingRef.current.has(current.productId)) {
        return current;
      }
      return null;
    });
  }, []);

  const confirmRemove = useCallback(async () => {
    if (!pendingRemovalItem) {
      return;
    }
    await removeItem(pendingRemovalItem.productId, pendingRemovalItem.name);
  }, [pendingRemovalItem, removeItem]);

  const loading = fetchState === null || fetchState.attempt !== attempt;
  const cart = loading ? null : fetchState.cart;
  const error = loading ? null : fetchState.error;
  const isAnyMutating = mutatingProductIds.size > 0;
  const isConfirmingRemoval =
    pendingRemovalItem !== null && mutatingProductIds.has(pendingRemovalItem.productId);

  return {
    cart,
    loading,
    error,
    mutatingProductIds,
    isAnyMutating,
    pendingRemovalItem,
    isConfirmingRemoval,
    retry,
    updateQuantity,
    removeItem,
    openRemoveDialog,
    closeRemoveDialog,
    confirmRemove,
  };
}

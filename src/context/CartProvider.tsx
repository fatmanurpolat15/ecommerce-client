import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import axios from "axios";
import { getCart } from "../api/cartApi";
import type { CartResponse } from "../types/api";
import { CartContext } from "./cartContextValue";
import { useAuth } from "./useAuth";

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

interface CartCountState {
  sessionKey: string | null;
  count: number;
}

export function CartProvider({ children }: PropsWithChildren) {
  const { token, user, loading: authLoading } = useAuth();

  const sessionKey =
    !authLoading && token && user?.role === "CUSTOMER"
      ? String(user.id)
      : null;

  const [countState, setCountState] = useState<CartCountState>({
    sessionKey: null,
    count: 0,
  });

  const sessionKeyRef = useRef<string | null>(sessionKey);
  const syncVersionRef = useRef(0);

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
  }, [sessionKey]);

  useEffect(() => {
    if (!sessionKey) {
      return;
    }

    const controller = new AbortController();
    const requestVersion = ++syncVersionRef.current;

    getCart(controller.signal)
      .then((cart) => {
        if (controller.signal.aborted || syncVersionRef.current !== requestVersion) {
          return;
        }
        setCountState({
          sessionKey,
          count: Math.max(0, cart.totalItemCount),
        });
      })
      .catch((caught: unknown) => {
        if (
          isAbortError(caught, controller.signal) ||
          syncVersionRef.current !== requestVersion
        ) {
          return;
        }
        // Explicit non-blocking fallback so auxiliary badge hydration never disrupts non-cart pages.
        setCountState({ sessionKey, count: 0 });
      });

    return () => {
      controller.abort();
    };
  }, [sessionKey]);

  const syncFromCart = useCallback((cart: CartResponse) => {
    syncVersionRef.current += 1;
    const activeKey = sessionKeyRef.current;
    if (!activeKey) {
      setCountState({ sessionKey: null, count: 0 });
      return;
    }
    setCountState({
      sessionKey: activeKey,
      count: Math.max(0, cart.totalItemCount),
    });
  }, []);

  const refreshCartCount = useCallback(async () => {
    const activeKey = sessionKeyRef.current;
    if (!activeKey) {
      syncVersionRef.current += 1;
      setCountState({ sessionKey: null, count: 0 });
      return;
    }
    const requestVersion = ++syncVersionRef.current;
    try {
      const cart = await getCart();
      if (
        sessionKeyRef.current === activeKey &&
        syncVersionRef.current === requestVersion
      ) {
        setCountState({
          sessionKey: activeKey,
          count: Math.max(0, cart.totalItemCount),
        });
      }
    } catch {
      if (
        sessionKeyRef.current === activeKey &&
        syncVersionRef.current === requestVersion
      ) {
        setCountState({ sessionKey: activeKey, count: 0 });
      }
    }
  }, []);

  const resetCartCount = useCallback(() => {
    syncVersionRef.current += 1;
    setCountState({ sessionKey: null, count: 0 });
  }, []);

  const itemCount =
    sessionKey !== null && countState.sessionKey === sessionKey
      ? countState.count
      : 0;

  const value = useMemo(
    () => ({
      itemCount,
      syncFromCart,
      refreshCartCount,
      resetCartCount,
    }),
    [itemCount, syncFromCart, refreshCartCount, resetCartCount],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

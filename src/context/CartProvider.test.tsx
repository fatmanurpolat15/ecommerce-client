import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCart } from "../api/cartApi";
import type { CartResponse, User } from "../types/api";
import { AuthContext } from "./authContextValue";
import type { AuthContextValue } from "./authContextValue";
import { CartProvider } from "./CartProvider";
import { useCart } from "./useCart";

vi.mock("../api/cartApi", () => ({
  getCart: vi.fn(),
}));

const mockedGetCart = vi.mocked(getCart);

const CUSTOMER_USER: User = {
  id: 10,
  email: "customer@example.com",
  name: "Elif Demir",
  role: "CUSTOMER",
};

const ADMIN_USER: User = {
  id: 99,
  email: "admin@example.com",
  name: "Kerem Kaya",
  role: "ADMIN",
};

function makeCart(totalItemCount: number): CartResponse {
  return {
    items: {},
    subtotal: 0,
    totalPrice: 0,
    currency: "TRY",
    totalItemCount,
  };
}

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    token: null,
    user: null,
    loading: false,
    sessionError: null,
    login: vi.fn().mockResolvedValue(undefined),
    register: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    retrySession: vi.fn(),
    isAdmin: false,
    ...overrides,
  };
}

function CartConsumer({ syncCount = 5 }: { syncCount?: number }) {
  const { itemCount, syncFromCart, refreshCartCount, resetCartCount } = useCart();

  return (
    <div>
      <span data-testid="cart-count">{itemCount}</span>
      <button type="button" onClick={() => syncFromCart(makeCart(syncCount))}>
        Sync
      </button>
      <button
        type="button"
        onClick={() => {
          void refreshCartCount();
        }}
      >
        Refresh
      </button>
      <button type="button" onClick={resetCartCount}>
        Reset
      </button>
    </div>
  );
}

describe("CartProvider (FR-017, SC-006)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws a helpful error if useCart is called outside CartProvider", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => render(<CartConsumer />)).toThrow(
        "useCart must be used within CartProvider",
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("hydrates itemCount on CUSTOMER login/mount via getCart(signal) and aborts on unmount", async () => {
    let receivedSignal: AbortSignal | undefined;
    mockedGetCart.mockImplementationOnce((signal) => {
      receivedSignal = signal;
      return Promise.resolve(makeCart(4));
    });

    const authValue = createAuthValue({
      token: "customer-jwt",
      user: CUSTOMER_USER,
      loading: false,
    });

    const { unmount } = render(
      <AuthContext.Provider value={authValue}>
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    expect(mockedGetCart).toHaveBeenCalledTimes(1);
    expect(receivedSignal).toBeInstanceOf(AbortSignal);
    expect(receivedSignal?.aborted).toBe(false);

    await waitFor(() => {
      expect(screen.getByTestId("cart-count")).toHaveTextContent("4");
    });

    unmount();
    expect(receivedSignal?.aborted).toBe(true);
  });

  it("updates itemCount immediately on syncFromCart and prevents a slower initial getCart from overwriting it", async () => {
    const user = userEvent.setup();
    let resolveInitialCart!: (cart: CartResponse) => void;
    mockedGetCart.mockImplementationOnce(
      () =>
        new Promise<CartResponse>((resolve) => {
          resolveInitialCart = resolve;
        }),
    );

    const authValue = createAuthValue({
      token: "customer-jwt",
      user: CUSTOMER_USER,
      loading: false,
    });

    render(
      <AuthContext.Provider value={authValue}>
        <CartProvider>
          <CartConsumer syncCount={7} />
        </CartProvider>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");

    await user.click(screen.getByRole("button", { name: "Sync" }));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("7");

    // Now the stale initial hydration resolves with an older count (2); it must NOT overwrite 7.
    await act(async () => {
      resolveInitialCart(makeCart(2));
      await Promise.resolve();
    });

    expect(screen.getByTestId("cart-count")).toHaveTextContent("7");
  });

  it("skips getCart and keeps itemCount at 0 for guests, ADMIN users, and while auth is loading", () => {
    const guestAuth = createAuthValue({ token: null, user: null, loading: false });
    const { rerender } = render(
      <AuthContext.Provider value={guestAuth}>
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
    expect(mockedGetCart).not.toHaveBeenCalled();

    const adminAuth = createAuthValue({
      token: "admin-jwt",
      user: ADMIN_USER,
      loading: false,
      isAdmin: true,
    });
    rerender(
      <AuthContext.Provider value={adminAuth}>
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
    expect(mockedGetCart).not.toHaveBeenCalled();

    const loadingAuth = createAuthValue({
      token: "customer-jwt",
      user: CUSTOMER_USER,
      loading: true,
    });
    rerender(
      <AuthContext.Provider value={loadingAuth}>
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
    expect(mockedGetCart).not.toHaveBeenCalled();
  });

  it("resets itemCount immediately to 0 on logout and supports resetCartCount/refreshCartCount", async () => {
    const user = userEvent.setup();
    mockedGetCart
      .mockResolvedValueOnce(makeCart(3))
      .mockResolvedValueOnce(makeCart(6));

    const customerAuth = createAuthValue({
      token: "customer-jwt",
      user: CUSTOMER_USER,
      loading: false,
    });

    const { rerender } = render(
      <AuthContext.Provider value={customerAuth}>
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("cart-count")).toHaveTextContent("3");
    });

    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => {
      expect(screen.getByTestId("cart-count")).toHaveTextContent("6");
    });

    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");

    await user.click(screen.getByRole("button", { name: "Sync" }));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("5");

    // Simulate logout
    rerender(
      <AuthContext.Provider value={createAuthValue({ token: null, user: null, loading: false })}>
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
  });

  it("falls back gracefully to itemCount = 0 without throwing when background getCart rejects", async () => {
    mockedGetCart.mockRejectedValueOnce(new Error("Network error"));

    const customerAuth = createAuthValue({
      token: "customer-jwt",
      user: CUSTOMER_USER,
      loading: false,
    });

    render(
      <AuthContext.Provider value={customerAuth}>
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(mockedGetCart).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
  });

  it("keeps itemCount intact without redundant getCart calls on silent JWT token rotation for the same CUSTOMER", async () => {
    mockedGetCart.mockResolvedValueOnce(makeCart(4));

    const { rerender } = render(
      <AuthContext.Provider
        value={createAuthValue({
          token: "customer-jwt-v1",
          user: CUSTOMER_USER,
          loading: false,
        })}
      >
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("cart-count")).toHaveTextContent("4");
    });
    expect(mockedGetCart).toHaveBeenCalledTimes(1);

    // Rotate JWT token silently while keeping the same CUSTOMER user.id
    rerender(
      <AuthContext.Provider
        value={createAuthValue({
          token: "customer-jwt-v2-refreshed",
          user: { ...CUSTOMER_USER },
          loading: false,
        })}
      >
        <CartProvider>
          <CartConsumer />
        </CartProvider>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId("cart-count")).toHaveTextContent("4");
    expect(mockedGetCart).toHaveBeenCalledTimes(1);
  });
});

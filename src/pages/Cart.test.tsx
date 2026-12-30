import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import {
  getCart,
  removeCartItem,
  updateCartItemQuantity,
} from "../api/cartApi";
import { AuthContext } from "../context/authContextValue";
import type { AuthContextValue } from "../context/authContextValue";
import { CartContext } from "../context/cartContextValue";
import type { CartContextValue } from "../context/cartContextValue";
import { CartProvider } from "../context/CartProvider";
import i18n from "../i18n";
import type { CartItem, CartResponse, User } from "../types/api";
import { formatProductPrice } from "../utils/currency";
import Cart from "./Cart";

vi.mock("../api/cartApi", () => ({
  getCart: vi.fn(),
  addCartItem: vi.fn(),
  updateCartItemQuantity: vi.fn(),
  removeCartItem: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockedGetCart = vi.mocked(getCart);
const mockedUpdateCartItemQuantity = vi.mocked(updateCartItemQuantity);
const mockedRemoveCartItem = vi.mocked(removeCartItem);
const mockedToast = vi.mocked(toast);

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

function makeItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    productId: 1,
    name: "MacBook Pro 14",
    price: 59999.99,
    quantity: 2,
    lineTotal: 119999.98,
    imageUrl: "https://cdn.example.com/macbook-pro-14.jpg",
    categoryName: "Bilgisayar",
    currency: "TRY",
    availableQuantity: 5,
    active: true,
    ...overrides,
  };
}

function makeCart(
  itemsList: CartItem[],
  overrides: Partial<Omit<CartResponse, "items">> = {},
): CartResponse {
  const items: Record<string, CartItem> = {};
  let subtotal = 0;
  let totalItemCount = 0;
  for (const item of itemsList) {
    items[String(item.productId)] = item;
    subtotal += item.lineTotal;
    totalItemCount += item.quantity;
  }
  const roundedSubtotal = Math.round(subtotal * 100) / 100;
  return {
    items,
    subtotal: roundedSubtotal,
    totalPrice: roundedSubtotal,
    currency: itemsList[0]?.currency ?? "TRY",
    totalItemCount,
    ...overrides,
  };
}

const EMPTY_CART: CartResponse = {
  items: {},
  subtotal: 0,
  totalPrice: 0,
  currency: "TRY",
  totalItemCount: 0,
};

function createAuthValue(
  role: "GUEST" | "CUSTOMER" | "ADMIN" = "CUSTOMER",
): AuthContextValue {
  if (role === "CUSTOMER") {
    return {
      token: "customer-jwt",
      user: CUSTOMER_USER,
      loading: false,
      sessionError: null,
      login: vi.fn().mockResolvedValue(undefined),
      register: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      retrySession: vi.fn(),
      isAdmin: false,
    };
  }
  if (role === "ADMIN") {
    return {
      token: "admin-jwt",
      user: ADMIN_USER,
      loading: false,
      sessionError: null,
      login: vi.fn().mockResolvedValue(undefined),
      register: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      retrySession: vi.fn(),
      isAdmin: true,
    };
  }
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
  };
}

function createCartValue(overrides: Partial<CartContextValue> = {}): CartContextValue {
  return {
    itemCount: 0,
    syncFromCart: vi.fn(),
    refreshCartCount: vi.fn().mockResolvedValue(undefined),
    resetCartCount: vi.fn(),
    ...overrides,
  };
}

function createAxiosError(status?: number, message = "Request failed"): AxiosError {
  const config = { headers: new AxiosHeaders() };
  if (status === undefined) {
    return new AxiosError("Network Error", "ERR_NETWORK", config);
  }
  return new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: {
      status,
      message,
      timestamp: "2026-12-27T17:30:00Z",
    },
  });
}

function LocationProbe({ testId }: { testId: string }) {
  const location = useLocation();
  return (
    <div data-testid={testId}>
      <span data-testid={`${testId}-url`}>{`${location.pathname}${location.search}`}</span>
      <span data-testid={`${testId}-state`}>{JSON.stringify(location.state)}</span>
    </div>
  );
}

function renderCartPage(cartOverrides: Partial<CartContextValue> = {}) {
  const cartValue = createCartValue(cartOverrides);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={createAuthValue("CUSTOMER")}>
        <CartContext.Provider value={cartValue}>
          <MemoryRouter initialEntries={["/cart"]}>
            <Routes>
              <Route path="/cart" element={<Cart />} />
              <Route path="/products" element={<LocationProbe testId="products-page" />} />
              <Route path="/products/:id" element={<LocationProbe testId="product-detail-page" />} />
              <Route path="/checkout" element={<LocationProbe testId="checkout-page" />} />
            </Routes>
          </MemoryRouter>
        </CartContext.Provider>
      </AuthContext.Provider>
    </I18nextProvider>,
  );

  return { ...view, cartValue };
}

function renderAppAt(
  initialPath: string,
  role: "GUEST" | "CUSTOMER" | "ADMIN",
  useRealCartProvider = false,
) {
  const cartValue = createCartValue();
  const authValue = createAuthValue(role);
  const tree = (
    <MemoryRouter initialEntries={[initialPath]}>
      <App />
      <Routes>
        <Route path="*" element={<LocationProbe testId="app-location" />} />
      </Routes>
    </MemoryRouter>
  );

  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={authValue}>
        {useRealCartProvider ? (
          <CartProvider>{tree}</CartProvider>
        ) : (
          <CartContext.Provider value={cartValue}>{tree}</CartContext.Provider>
        )}
      </AuthContext.Provider>
    </I18nextProvider>,
  );

  return { ...view, cartValue };
}

describe("Cart Page (FR-001 through FR-018)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("tr");
  });

  describe("FR-001: Route RBAC for /cart and /checkout", () => {
    it("allows CUSTOMER to access /cart and /checkout", async () => {
      mockedGetCart.mockResolvedValueOnce(EMPTY_CART);

      const cartView = renderAppAt("/cart", "CUSTOMER");
      expect(await screen.findByRole("heading", { level: 1, name: "Sepetim" })).toBeInTheDocument();
      cartView.unmount();

      renderAppAt("/checkout", "CUSTOMER");
      expect(await screen.findByRole("heading", { level: 1, name: "Ödeme" })).toBeInTheDocument();
      expect(screen.getByText("Bu sayfa çok yakında eklenecek.")).toBeInTheDocument();
    });

    it("redirects guest from /cart and /checkout to /login preserving state.from", async () => {
      const cartView = renderAppAt("/cart", "GUEST");
      expect(await screen.findByTestId("app-location-url")).toHaveTextContent("/login");
      expect(screen.getByTestId("app-location-state")).toHaveTextContent(
        JSON.stringify({ from: "/cart" }),
      );
      expect(mockedGetCart).not.toHaveBeenCalled();
      cartView.unmount();

      renderAppAt("/checkout", "GUEST");
      expect(await screen.findByTestId("app-location-url")).toHaveTextContent("/login");
      expect(screen.getByTestId("app-location-state")).toHaveTextContent(
        JSON.stringify({ from: "/checkout" }),
      );
    });

    it("blocks ADMIN on /cart and /checkout with forbidden toast and redirects to /products", async () => {
      const cartView = renderAppAt("/cart", "ADMIN");
      await waitFor(() => {
        expect(screen.getByTestId("app-location-url")).toHaveTextContent("/products");
        expect(mockedToast.error).toHaveBeenCalledWith("Bu sayfaya erişim yetkiniz yok.");
      });
      expect(mockedGetCart).not.toHaveBeenCalled();
      cartView.unmount();

      vi.clearAllMocks();

      renderAppAt("/checkout", "ADMIN");
      await waitFor(() => {
        expect(screen.getByTestId("app-location-url")).toHaveTextContent("/products");
        expect(mockedToast.error).toHaveBeenCalledWith("Bu sayfaya erişim yetkiniz yok.");
      });
    });
  });

  describe("FR-002 & FR-003: Loading skeleton and AbortController cancellation", () => {
    it("renders role='status' loading skeleton while fetching and aborts request on unmount", () => {
      let receivedSignal: AbortSignal | undefined;
      mockedGetCart.mockImplementationOnce((signal) => {
        receivedSignal = signal;
        return new Promise<CartResponse>(() => {});
      });

      const { unmount } = renderCartPage();

      expect(
        screen.getByRole("status", { name: "Sepetiniz yükleniyor..." }),
      ).toBeInTheDocument();
      expect(receivedSignal).toBeInstanceOf(AbortSignal);
      expect(receivedSignal?.aborted).toBe(false);

      unmount();
      expect(receivedSignal?.aborted).toBe(true);
    });
  });

  describe("FR-004: Initial fetch error recovery with Retry", () => {
    it("renders role='alert' error panel and reloads cart when Retry is clicked", async () => {
      const user = userEvent.setup();
      const validCart = makeCart([makeItem()]);
      mockedGetCart
        .mockRejectedValueOnce(createAxiosError(500, "Server exploded"))
        .mockResolvedValueOnce(validCart);

      renderCartPage();

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Sepet yüklenemedi");
      expect(alert).toHaveTextContent("Sunucuda bir hata oluştu. Lütfen tekrar deneyin.");

      await user.click(screen.getByRole("button", { name: "Tekrar Dene" }));

      expect(await screen.findByRole("link", { name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(mockedGetCart).toHaveBeenCalledTimes(2);
    });
  });

  describe("FR-005: Empty cart state and Start Shopping CTA", () => {
    it("renders localized empty cart view and links to /products in tr and en", async () => {
      mockedGetCart.mockResolvedValueOnce(EMPTY_CART);

      const { cartValue } = renderCartPage();

      expect(await screen.findByRole("heading", { level: 2, name: "Sepetiniz boş" })).toBeInTheDocument();
      const startLinkTr = screen.getByRole("link", { name: "Alışverişe Başla" });
      expect(startLinkTr).toHaveAttribute("href", "/products");
      expect(cartValue.syncFromCart).toHaveBeenCalledWith(EMPTY_CART);

      await act(async () => {
        await i18n.changeLanguage("en");
      });

      expect(screen.getByRole("heading", { level: 2, name: "Your cart is empty" })).toBeInTheDocument();
      const startLinkEn = screen.getByRole("link", { name: "Start Shopping" });
      expect(startLinkEn).toHaveAttribute("href", "/products");
    });
  });

  describe("FR-006 & FR-007: Populated cart display, image fallback, and server-authoritative totals", () => {
    it("displays product thumbnail, fallback on error/missing image, clickable name link, category, and server-authoritative formatted prices", async () => {
      const itemWithImage = makeItem({
        productId: 1,
        name: "MacBook Pro 14",
        price: 59999.99,
        quantity: 2,
        lineTotal: 119999.98,
        categoryName: "Bilgisayar",
        currency: "TRY",
      });
      const itemWithoutImage = makeItem({
        productId: 2,
        name: "Mechanical Keyboard",
        price: 2500,
        quantity: 1,
        lineTotal: 2500,
        imageUrl: null,
        categoryName: "Klavye",
        currency: "TRY",
        availableQuantity: 8,
      });

      // Intentionally supply distinct server-authoritative subtotal/totalPrice to verify zero client-side arithmetic
      const serverAuthoritativeCart: CartResponse = {
        items: {
          "1": itemWithImage,
          "2": itemWithoutImage,
        },
        subtotal: 122499.98,
        totalPrice: 121999.98,
        currency: "TRY",
        totalItemCount: 3,
      };
      mockedGetCart.mockResolvedValueOnce(serverAuthoritativeCart);

      renderCartPage();

      const macbookLink = await screen.findByRole("link", { name: "MacBook Pro 14" });
      expect(macbookLink).toHaveAttribute("href", "/products/1");

      const keyboardLink = screen.getByRole("link", { name: "Mechanical Keyboard" });
      expect(keyboardLink).toHaveAttribute("href", "/products/2");

      // Localized categories
      expect(screen.getByText("Bilgisayar")).toBeInTheDocument();
      expect(screen.getByText("Klavye")).toBeInTheDocument();

      // Missing image renders fallback initial "K" for Klavye
      expect(screen.getByText("K")).toHaveAttribute("aria-hidden", "true");

      // Valid image renders img and switches to category fallback "B" on error
      const img = screen.getByRole("img", { name: "MacBook Pro 14" });
      expect(img).toHaveAttribute("src", itemWithImage.imageUrl);
      fireEvent.error(img);
      expect(screen.queryByRole("img", { name: "MacBook Pro 14" })).not.toBeInTheDocument();
      expect(screen.getByText("B")).toHaveAttribute("aria-hidden", "true");

      // Server-authoritative formatted monetary values via formatProductPrice
      expect(screen.getByText(formatProductPrice(59999.99, "TRY", "tr"))).toBeInTheDocument();
      expect(screen.getByText(formatProductPrice(119999.98, "TRY", "tr"))).toBeInTheDocument();
      expect(screen.getByText(formatProductPrice(122499.98, "TRY", "tr"))).toBeInTheDocument();
      expect(screen.getByText(formatProductPrice(121999.98, "TRY", "tr"))).toBeInTheDocument();
    });
  });

  describe("FR-008, FR-009, FR-010: Quantity stepper bounds, single-round-trip updates, and decrement clamping", () => {
    it("disables '-' at quantity=1 and '+' at min(10, availableQuantity)", async () => {
      const qtyOneItem = makeItem({
        productId: 1,
        name: "Single Unit Item",
        quantity: 1,
        lineTotal: 100,
        price: 100,
        availableQuantity: 5,
      });
      const stockCapItem = makeItem({
        productId: 2,
        name: "Stock Capped Item",
        quantity: 4,
        lineTotal: 400,
        price: 100,
        availableQuantity: 4,
      });
      const maxLimitItem = makeItem({
        productId: 3,
        name: "Max Ten Item",
        quantity: 10,
        lineTotal: 1000,
        price: 100,
        availableQuantity: 25,
      });
      mockedGetCart.mockResolvedValueOnce(
        makeCart([qtyOneItem, stockCapItem, maxLimitItem]),
      );

      renderCartPage();

      await screen.findByRole("link", { name: "Single Unit Item" });

      expect(
        screen.getByRole("button", { name: "Single Unit Item için adedi azalt" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Single Unit Item için adedi artır" }),
      ).toBeEnabled();

      expect(
        screen.getByRole("button", { name: "Stock Capped Item için adedi azalt" }),
      ).toBeEnabled();
      expect(
        screen.getByRole("button", { name: "Stock Capped Item için adedi artır" }),
      ).toBeDisabled();

      expect(
        screen.getByRole("button", { name: "Max Ten Item için adedi azalt" }),
      ).toBeEnabled();
      expect(
        screen.getByRole("button", { name: "Max Ten Item için adedi artır" }),
      ).toBeDisabled();
    });

    it("increments quantity in 1 round-trip and updates line total, order summary, and syncFromCart", async () => {
      const user = userEvent.setup();
      const initialItem = makeItem({
        productId: 1,
        name: "MacBook Pro 14",
        price: 1000,
        quantity: 2,
        lineTotal: 2000,
        availableQuantity: 5,
      });
      const updatedItem = makeItem({
        productId: 1,
        name: "MacBook Pro 14",
        price: 1000,
        quantity: 3,
        lineTotal: 3000,
        availableQuantity: 5,
      });
      const initialCart = makeCart([initialItem]);
      const updatedCart = makeCart([updatedItem]);

      mockedGetCart.mockResolvedValueOnce(initialCart);
      mockedUpdateCartItemQuantity.mockResolvedValueOnce(updatedCart);

      const { cartValue } = renderCartPage();

      await screen.findByRole("link", { name: "MacBook Pro 14" });
      await user.click(
        screen.getByRole("button", { name: "MacBook Pro 14 için adedi artır" }),
      );

      expect(mockedUpdateCartItemQuantity).toHaveBeenCalledTimes(1);
      expect(mockedUpdateCartItemQuantity).toHaveBeenCalledWith(1, 3);

      await waitFor(() => {
        expect(screen.getByText("MacBook Pro 14 adedi: 3")).toBeInTheDocument();
        expect(cartValue.syncFromCart).toHaveBeenLastCalledWith(updatedCart);
      });

      // Single round-trip: no extra getCart call after PUT
      expect(mockedGetCart).toHaveBeenCalledTimes(1);
      expect(
        screen.getAllByText(formatProductPrice(3000, "TRY", "tr")).length,
      ).toBeGreaterThanOrEqual(2);
    });

    it("clamps decrement directly to availableQuantity on insufficient-stock item (qty=5, stock=3 -> 3)", async () => {
      const user = userEvent.setup();
      const insufficientItem = makeItem({
        productId: 7,
        name: "Gaming Mouse",
        price: 500,
        quantity: 5,
        lineTotal: 2500,
        availableQuantity: 3,
      });
      const clampedItem = makeItem({
        productId: 7,
        name: "Gaming Mouse",
        price: 500,
        quantity: 3,
        lineTotal: 1500,
        availableQuantity: 3,
      });

      mockedGetCart.mockResolvedValueOnce(makeCart([insufficientItem]));
      mockedUpdateCartItemQuantity.mockResolvedValueOnce(makeCart([clampedItem]));

      renderCartPage();

      await screen.findByRole("link", { name: "Gaming Mouse" });
      expect(screen.getByText("En fazla 3 adet mevcut")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Gaming Mouse için adedi artır" }),
      ).toBeDisabled();

      const decBtn = screen.getByRole("button", { name: "Gaming Mouse için adedi azalt" });
      expect(decBtn).toBeEnabled();
      await user.click(decBtn);

      expect(mockedUpdateCartItemQuantity).toHaveBeenCalledTimes(1);
      expect(mockedUpdateCartItemQuantity).toHaveBeenCalledWith(7, 3);

      await waitFor(() => {
        expect(screen.getByText("Gaming Mouse adedi: 3")).toBeInTheDocument();
        expect(screen.queryByText("En fazla 3 adet mevcut")).not.toBeInTheDocument();
      });
      expect(screen.getByRole("button", { name: "Sipariş Ver" })).toBeEnabled();
    });
  });

  describe("FR-011 & SC-003: Per-row concurrency lock and checkout disable while mutating", () => {
    it("prevents duplicate requests on rapid double-clicks, disables row controls and Checkout until settled", async () => {
      const initialItem = makeItem({
        productId: 1,
        name: "MacBook Pro 14",
        price: 1000,
        quantity: 2,
        lineTotal: 2000,
        availableQuantity: 5,
      });
      const updatedItem = makeItem({
        ...initialItem,
        quantity: 3,
        lineTotal: 3000,
      });

      let resolveUpdate!: (cart: CartResponse) => void;
      mockedGetCart.mockResolvedValueOnce(makeCart([initialItem]));
      mockedUpdateCartItemQuantity.mockImplementationOnce(
        () =>
          new Promise<CartResponse>((resolve) => {
            resolveUpdate = resolve;
          }),
      );

      renderCartPage();

      await screen.findByRole("link", { name: "MacBook Pro 14" });
      const incBtn = screen.getByRole("button", { name: "MacBook Pro 14 için adedi artır" });
      const decBtn = screen.getByRole("button", { name: "MacBook Pro 14 için adedi azalt" });
      const removeBtn = screen.getByRole("button", {
        name: "MacBook Pro 14 ürününü sepetten kaldır",
      });
      const checkoutBtn = screen.getByRole("button", { name: "Sipariş Ver" });

      // Rapid clicks on +, -, and Remove before request settles
      fireEvent.click(incBtn);
      fireEvent.click(incBtn);
      fireEvent.click(decBtn);
      fireEvent.click(removeBtn);

      expect(mockedUpdateCartItemQuantity).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(incBtn).toBeDisabled();
      expect(decBtn).toBeDisabled();
      expect(removeBtn).toBeDisabled();
      expect(checkoutBtn).toBeDisabled();
      expect(screen.getByText("Güncelleniyor...")).toBeInTheDocument();

      await act(async () => {
        resolveUpdate(makeCart([updatedItem]));
        await Promise.resolve();
      });

      await waitFor(() => {
        expect(incBtn).toBeEnabled();
        expect(decBtn).toBeEnabled();
        expect(removeBtn).toBeEnabled();
        expect(checkoutBtn).toBeEnabled();
      });
    });
  });

  describe("FR-012, FR-013 & SC-002: Accessible custom ConfirmDialog removal (zero window.confirm)", () => {
    it("opens ConfirmDialog without calling window.confirm, cancels cleanly on Cancel/Escape, and deletes + resyncs to empty state on Confirm", async () => {
      const user = userEvent.setup();
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

      try {
        const onlyItem = makeItem({
          productId: 5,
          name: "Sony WH-1000XM5",
          price: 12000,
          quantity: 1,
          lineTotal: 12000,
          categoryName: "Kulaklık",
        });

        mockedGetCart
          .mockResolvedValueOnce(makeCart([onlyItem]))
          .mockResolvedValueOnce(EMPTY_CART);
        mockedRemoveCartItem.mockResolvedValueOnce(undefined);

        const { cartValue } = renderCartPage();

        await screen.findByRole("link", { name: "Sony WH-1000XM5" });
        const removeButton = screen.getByRole("button", {
          name: "Sony WH-1000XM5 ürününü sepetten kaldır",
        });

        // Open dialog -> Cancel button
        await user.click(removeButton);
        expect(confirmSpy).not.toHaveBeenCalled();

        const dialog = screen.getByRole("dialog");
        expect(dialog).toHaveAttribute("aria-modal", "true");
        expect(dialog).toHaveTextContent("Ürünü Sepetten Kaldır");
        expect(dialog).toHaveTextContent("Sony WH-1000XM5");

        await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(mockedRemoveCartItem).not.toHaveBeenCalled();

        // Open dialog -> Escape dismissal
        await user.click(removeButton);
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        fireEvent.keyDown(window, { key: "Escape" });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(mockedRemoveCartItem).not.toHaveBeenCalled();

        // Open dialog -> Confirm removal
        await user.click(removeButton);
        const confirmBtn = within(screen.getByRole("dialog")).getByRole("button", {
          name: "Evet, Kaldır",
        });
        await user.click(confirmBtn);

        await waitFor(() => {
          expect(mockedRemoveCartItem).toHaveBeenCalledTimes(1);
          expect(mockedRemoveCartItem).toHaveBeenCalledWith(5);
          expect(mockedGetCart).toHaveBeenCalledTimes(2);
          expect(cartValue.syncFromCart).toHaveBeenLastCalledWith(EMPTY_CART);
          expect(mockedToast.success).toHaveBeenCalledWith(
            "Sony WH-1000XM5 sepetten kaldırıldı.",
          );
          expect(
            screen.getByRole("heading", { level: 2, name: "Sepetiniz boş" }),
          ).toBeInTheDocument();
        });
        expect(confirmSpy).not.toHaveBeenCalled();
      } finally {
        confirmSpy.mockRestore();
      }
    });
  });

  describe("FR-014: Error toast + automatic GET /cart resync on 400, 404, 409", () => {
    it.each([
      { status: 400, message: "Yetersiz stok" },
      { status: 404, message: "Ürün sepette bulunamadı" },
      { status: 409, message: "Stok çakışması" },
    ])(
      "shows error toast and automatically resyncs cart on HTTP $status update failure",
      async ({ status, message }) => {
        const user = userEvent.setup();
        const initialItem = makeItem({
          productId: 1,
          name: "MacBook Pro 14",
          quantity: 2,
          availableQuantity: 5,
        });
        const resyncedItem = makeItem({
          productId: 1,
          name: "MacBook Pro 14",
          quantity: 2,
          availableQuantity: 1,
        });

        mockedGetCart
          .mockResolvedValueOnce(makeCart([initialItem]))
          .mockResolvedValueOnce(makeCart([resyncedItem]));
        mockedUpdateCartItemQuantity.mockRejectedValueOnce(
          createAxiosError(status, message),
        );

        const { cartValue } = renderCartPage();

        await screen.findByRole("link", { name: "MacBook Pro 14" });
        await user.click(
          screen.getByRole("button", { name: "MacBook Pro 14 için adedi artır" }),
        );

        await waitFor(() => {
          expect(mockedToast.error).toHaveBeenCalledWith(message);
          expect(mockedGetCart).toHaveBeenCalledTimes(2);
          expect(cartValue.syncFromCart).toHaveBeenLastCalledWith(
            makeCart([resyncedItem]),
          );
        });
        expect(screen.getByText("En fazla 1 adet mevcut")).toBeInTheDocument();
      },
    );

    it("shows error toast and resyncs on 404 remove failure, but does NOT resync on 500 error", async () => {
      const user = userEvent.setup();
      const item = makeItem({ productId: 1, name: "MacBook Pro 14", quantity: 2, availableQuantity: 5 });

      mockedGetCart
        .mockResolvedValueOnce(makeCart([item]))
        .mockResolvedValueOnce(EMPTY_CART);
      mockedUpdateCartItemQuantity.mockRejectedValueOnce(
        createAxiosError(500, "Server exploded"),
      );
      mockedRemoveCartItem.mockRejectedValueOnce(
        createAxiosError(404, "Ürün bulunamadı"),
      );

      renderCartPage();
      await screen.findByRole("link", { name: "MacBook Pro 14" });

      // 500 on update -> toast error, NO resync getCart
      await user.click(
        screen.getByRole("button", { name: "MacBook Pro 14 için adedi artır" }),
      );
      await waitFor(() => {
        expect(mockedToast.error).toHaveBeenCalledWith(
          "Sunucuda bir hata oluştu. Lütfen tekrar deneyin.",
        );
      });
      expect(mockedGetCart).toHaveBeenCalledTimes(1);

      // 404 on remove -> toast error + automatic resync getCart -> transitions to empty
      await user.click(
        screen.getByRole("button", { name: "MacBook Pro 14 ürününü sepetten kaldır" }),
      );
      await user.click(
        within(screen.getByRole("dialog")).getByRole("button", { name: "Evet, Kaldır" }),
      );

      await waitFor(() => {
        expect(mockedToast.error).toHaveBeenCalledWith("Ürün bulunamadı");
        expect(mockedGetCart).toHaveBeenCalledTimes(2);
        expect(
          screen.getByRole("heading", { level: 2, name: "Sepetiniz boş" }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("FR-015 & SC-004: Availability & stock warning badges and checkout blocking", () => {
    it("displays INACTIVE, OUT_OF_STOCK, and INSUFFICIENT_STOCK badges, disables controls appropriately, and blocks Checkout with explanation", async () => {
      const inactiveItem = makeItem({
        productId: 1,
        name: "Discontinued Laptop",
        active: false,
        availableQuantity: 5,
        quantity: 2,
      });
      const oosItem = makeItem({
        productId: 2,
        name: "Sold Out Phone",
        active: true,
        availableQuantity: 0,
        quantity: 1,
      });
      const insufficientItem = makeItem({
        productId: 3,
        name: "Low Stock Mouse",
        active: true,
        availableQuantity: 2,
        quantity: 4,
      });

      mockedGetCart.mockResolvedValueOnce(
        makeCart([inactiveItem, oosItem, insufficientItem]),
      );

      renderCartPage();

      await screen.findByRole("link", { name: "Discontinued Laptop" });

      // Badges (Turkish)
      expect(screen.getByText("Satışta Değil")).toBeInTheDocument();
      expect(screen.getByText("Tükendi")).toBeInTheDocument();
      expect(screen.getByText("En fazla 2 adet mevcut")).toBeInTheDocument();

      // Inactive: - and + disabled, Remove enabled
      expect(
        screen.getByRole("button", { name: "Discontinued Laptop için adedi azalt" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Discontinued Laptop için adedi artır" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", {
          name: "Discontinued Laptop ürününü sepetten kaldır",
        }),
      ).toBeEnabled();

      // Out of Stock: - and + disabled, Remove enabled
      expect(
        screen.getByRole("button", { name: "Sold Out Phone için adedi azalt" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Sold Out Phone için adedi artır" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", {
          name: "Sold Out Phone ürününü sepetten kaldır",
        }),
      ).toBeEnabled();

      // Insufficient stock: + disabled, - enabled, Remove enabled
      expect(
        screen.getByRole("button", { name: "Low Stock Mouse için adedi azalt" }),
      ).toBeEnabled();
      expect(
        screen.getByRole("button", { name: "Low Stock Mouse için adedi artır" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", {
          name: "Low Stock Mouse ürününü sepetten kaldır",
        }),
      ).toBeEnabled();

      // Checkout disabled + visible alert notice
      expect(screen.getByRole("button", { name: "Sipariş Ver" })).toBeDisabled();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Sipariş verebilmek için satışta olmayan veya stok sınırını aşan ürünleri güncelleyin ya da sepetten kaldırın.",
      );

      // Switch to English and verify English issue badges & checkout notice
      await act(async () => {
        await i18n.changeLanguage("en");
      });

      expect(screen.getByText("Unavailable")).toBeInTheDocument();
      expect(screen.getByText("Out of Stock")).toBeInTheDocument();
      expect(screen.getByText("Only 2 available")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeDisabled();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Please update or remove unavailable or out-of-stock items before proceeding to checkout.",
      );
    });
  });

  describe("FR-016: Checkout navigation on valid cart", () => {
    it("navigates to /checkout placeholder page when Proceed to Checkout is clicked on a valid cart", async () => {
      const user = userEvent.setup();
      mockedGetCart.mockResolvedValueOnce(makeCart([makeItem()]));

      renderAppAt("/cart", "CUSTOMER");

      await screen.findByRole("link", { name: "MacBook Pro 14" });
      const checkoutBtn = screen.getByRole("button", { name: "Sipariş Ver" });
      expect(checkoutBtn).toBeEnabled();

      await user.click(checkoutBtn);

      expect(await screen.findByRole("heading", { level: 1, name: "Ödeme" })).toBeInTheDocument();
      expect(screen.getByTestId("app-location-url")).toHaveTextContent("/checkout");
    });
  });

  describe("FR-017 & FR-018: Live Navbar synchronization and bilingual tr/en parity", () => {
    it("updates Navbar cart badge live when quantity changes on /cart inside CartProvider", async () => {
      const user = userEvent.setup();
      const initialCart = makeCart([makeItem({ quantity: 2, lineTotal: 2000, price: 1000 })]);
      const updatedCart = makeCart([makeItem({ quantity: 3, lineTotal: 3000, price: 1000 })]);

      // 1st call: CartProvider mount hydration; 2nd call: useCartPage mount fetch
      mockedGetCart
        .mockResolvedValueOnce(initialCart)
        .mockResolvedValueOnce(initialCart);
      mockedUpdateCartItemQuantity.mockResolvedValueOnce(updatedCart);

      renderAppAt("/cart", "CUSTOMER", true);

      await screen.findByRole("link", { name: "MacBook Pro 14" });
      expect(await screen.findByRole("link", { name: "Sepet (2 ürün)" })).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: "MacBook Pro 14 için adedi artır" }),
      );

      expect(await screen.findByRole("link", { name: "Sepet (3 ürün)" })).toBeInTheDocument();
    });

    it("maintains full tr/en key and interpolation placeholder parity for cartPage, checkout, and cartWithCount", async () => {
      const trBundle = i18n.getResourceBundle("tr", "translation") as {
        checkout?: string;
        cartWithCount?: string;
        cartPage?: Record<string, string>;
      };
      const enBundle = i18n.getResourceBundle("en", "translation") as {
        checkout?: string;
        cartWithCount?: string;
        cartPage?: Record<string, string>;
      };

      expect(trBundle.checkout).toBeTruthy();
      expect(enBundle.checkout).toBeTruthy();
      expect(trBundle.cartWithCount).toContain("{{count}}");
      expect(enBundle.cartWithCount).toContain("{{count}}");

      const trCartPage = trBundle.cartPage ?? {};
      const enCartPage = enBundle.cartPage ?? {};
      const trKeys = Object.keys(trCartPage).sort();
      const enKeys = Object.keys(enCartPage).sort();

      expect(trKeys.length).toBeGreaterThan(0);
      expect(trKeys).toEqual(enKeys);

      const placeholderRegex = /\{\{[^}]+\}\}/g;
      for (const key of trKeys) {
        expect(trCartPage[key].trim().length, `tr.cartPage.${key}`).toBeGreaterThan(0);
        expect(enCartPage[key].trim().length, `en.cartPage.${key}`).toBeGreaterThan(0);
        const trPlaceholders = (trCartPage[key].match(placeholderRegex) ?? []).sort();
        const enPlaceholders = (enCartPage[key].match(placeholderRegex) ?? []).sort();
        expect(trPlaceholders, `cartPage.${key}`).toEqual(enPlaceholders);
      }

      // Render populated cart in English to verify runtime bilingual copy
      await i18n.changeLanguage("en");
      mockedGetCart.mockResolvedValueOnce(makeCart([makeItem()]));
      renderCartPage();

      expect(
        await screen.findByRole("heading", { level: 1, name: "Shopping Cart" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Order Summary")).toBeInTheDocument();
      expect(screen.getByText("Computers")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Continue Shopping" })).toHaveAttribute(
        "href",
        "/products",
      );
    });
  });
});

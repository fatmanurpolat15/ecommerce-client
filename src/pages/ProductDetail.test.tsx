import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { InitialEntry } from "react-router-dom";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { addCartItem } from "../api/cartApi";
import { getProductById } from "../api/productApi";
import { getStockByProductId } from "../api/stockApi";
import { AuthContext } from "../context/authContextValue";
import type { AuthContextValue } from "../context/authContextValue";
import { CartContext } from "../context/cartContextValue";
import type { CartContextValue } from "../context/cartContextValue";
import i18n from "../i18n";
import type { CartResponse, Product, StockResponse, User } from "../types/api";
import { formatProductPrice } from "../utils/currency";
import ProductDetail from "./ProductDetail";

vi.mock("../api/productApi", () => ({
  getProductById: vi.fn(),
}));

vi.mock("../api/stockApi", () => ({
  getStockByProductId: vi.fn(),
}));

vi.mock("../api/cartApi", () => ({
  addCartItem: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockedGetProductById = vi.mocked(getProductById);
const mockedGetStockByProductId = vi.mocked(getStockByProductId);
const mockedAddCartItem = vi.mocked(addCartItem);
const mockedToast = vi.mocked(toast);

const SAMPLE_PRODUCT: Product = {
  id: 1,
  name: "MacBook Pro 14",
  description: "M3 Pro, 18GB RAM, 512GB SSD",
  price: 59999.99,
  currency: "TRY",
  imageUrl: "https://cdn.example.com/macbook-pro-14.jpg",
  categoryName: "Bilgisayar",
  active: true,
  availableQuantity: 10,
};

const SAMPLE_STOCK: StockResponse = {
  id: 1,
  productId: 1,
  availableQuantity: 10,
  reservedQuantity: 0,
};

const SAMPLE_CART_RESPONSE: CartResponse = {
  items: {
    "1": {
      productId: 1,
      name: "MacBook Pro 14",
      price: 59999.99,
      quantity: 3,
      lineTotal: 179999.97,
      imageUrl: "https://cdn.example.com/macbook-pro-14.jpg",
      categoryName: "Bilgisayar",
      currency: "TRY",
      availableQuantity: 10,
      active: true,
    },
  },
  subtotal: 179999.97,
  totalPrice: 179999.97,
  currency: "TRY",
  totalItemCount: 3,
};

const CUSTOMER_USER: User = {
  id: 10,
  email: "customer@example.com",
  name: "Customer User",
  role: "CUSTOMER",
};

const ADMIN_USER: User = {
  id: 99,
  email: "admin@example.com",
  name: "Admin User",
  role: "ADMIN",
};

function createAuthValue(
  role: "GUEST" | "CUSTOMER" | "ADMIN" = "GUEST",
  authLoading = false,
): AuthContextValue {
  if (role === "CUSTOMER") {
    return {
      token: "customer-jwt",
      user: CUSTOMER_USER,
      loading: authLoading,
      sessionError: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn().mockResolvedValue(undefined),
      retrySession: vi.fn(),
      isAdmin: false,
    };
  }
  if (role === "ADMIN") {
    return {
      token: "admin-jwt",
      user: ADMIN_USER,
      loading: authLoading,
      sessionError: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn().mockResolvedValue(undefined),
      retrySession: vi.fn(),
      isAdmin: true,
    };
  }
  return {
    token: null,
    user: null,
    loading: authLoading,
    sessionError: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    retrySession: vi.fn(),
    isAdmin: false,
  };
}

function createAxiosError(status?: number, message = "Request failed"): AxiosError {
  const config = { headers: new AxiosHeaders() };
  if (status === undefined) {
    return new AxiosError("Network Error", "ERR_NETWORK", config);
  }
  return new AxiosError(message, "ERR_BAD_RESPONSE", config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: {
      status,
      message,
      timestamp: "2026-12-03T00:00:00Z",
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

function createCartValue(overrides: Partial<CartContextValue> = {}): CartContextValue {
  return {
    itemCount: 0,
    syncFromCart: vi.fn(),
    refreshCartCount: vi.fn().mockResolvedValue(undefined),
    resetCartCount: vi.fn(),
    ...overrides,
  };
}

interface RenderOptions {
  initialEntries?: InitialEntry[];
  initialIndex?: number;
  role?: "GUEST" | "CUSTOMER" | "ADMIN";
  authLoading?: boolean;
  cartOverrides?: Partial<CartContextValue>;
}

function renderProductDetail({
  initialEntries = ["/products/1"],
  initialIndex,
  role = "GUEST",
  authLoading = false,
  cartOverrides = {},
}: RenderOptions = {}) {
  const cartValue = createCartValue(cartOverrides);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={createAuthValue(role, authLoading)}>
        <CartContext.Provider value={cartValue}>
          <MemoryRouter initialEntries={initialEntries} initialIndex={initialIndex}>
            <Routes>
              <Route path="/products/:id" element={<ProductDetail />} />
              <Route path="/products" element={<LocationProbe testId="products-page" />} />
              <Route path="/login" element={<LocationProbe testId="login-page" />} />
            </Routes>
          </MemoryRouter>
        </CartContext.Provider>
      </AuthContext.Provider>
    </I18nextProvider>,
  );

  return { ...view, cartValue };
}

function expectQuantityReadout(value: number) {
  const status = screen.getByRole("status");
  expect(status).toHaveTextContent(`Seçili adet: ${value}`);
  expect(within(status).getByText(String(value))).toHaveAttribute("aria-hidden", "true");
}

describe("ProductDetail Page (EARS-02 through EARS-17)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    window.history.replaceState(null, "");
    await i18n.changeLanguage("tr");
  });

  describe("EARS-02 & EARS-07: Public route, Navbar layout, and core product details", () => {
    it("renders /products/:id publicly inside standard App Navbar layout for guests", async () => {
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      render(
        <I18nextProvider i18n={i18n}>
          <AuthContext.Provider value={createAuthValue("GUEST")}>
            <CartContext.Provider value={createCartValue()}>
              <MemoryRouter initialEntries={["/products/1"]}>
                <App />
              </MemoryRouter>
            </CartContext.Provider>
          </AuthContext.Provider>
        </I18nextProvider>,
      );

      expect(screen.getByRole("navigation")).toBeInTheDocument();
      expect(await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" })).toBeInTheDocument();
    });

    it("renders name (h1), localized category badge, description, formatted price, and generic In Stock badge when stock > 3", async () => {
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail();

      expect(await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(screen.getByText("Bilgisayar")).toBeInTheDocument();
      expect(screen.getByText("M3 Pro, 18GB RAM, 512GB SSD")).toBeInTheDocument();
      expect(
        screen.getByText(formatProductPrice(SAMPLE_PRODUCT.price, SAMPLE_PRODUCT.currency, "tr")),
      ).toBeInTheDocument();
      expect(screen.getByText("Stokta")).toBeInTheDocument();
      expect(screen.queryByText(/Stokta \(10 adet\)/i)).not.toBeInTheDocument();
    });

    it("hides exact stock count when availableQuantity is 4–5 and shows 'Son X adet' / 'Only X left' only when 1–3 remain", async () => {
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, availableQuantity: 5 });
      mockedGetStockByProductId.mockResolvedValueOnce({ ...SAMPLE_STOCK, availableQuantity: 5 });

      const { unmount } = renderProductDetail();
      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getByText("Stokta")).toBeInTheDocument();
      expect(screen.queryByText(/Son 5 adet/i)).not.toBeInTheDocument();
      unmount();

      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, availableQuantity: 3 });
      mockedGetStockByProductId.mockResolvedValueOnce({ ...SAMPLE_STOCK, availableQuantity: 3 });

      const { unmount: unmountLowTr } = renderProductDetail();
      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getByText("Son 3 adet")).toBeInTheDocument();
      unmountLowTr();

      await i18n.changeLanguage("en");
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, availableQuantity: 2 });
      mockedGetStockByProductId.mockResolvedValueOnce({ ...SAMPLE_STOCK, availableQuantity: 2 });

      renderProductDetail();
      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getByText("Only 2 left")).toBeInTheDocument();
    });

    it("renders localized fallback description when description is null or whitespace", async () => {
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, description: null });
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail();

      expect(await screen.findByText("Bu ürün için henüz açıklama eklenmemiştir.")).toBeInTheDocument();
    });
  });

  describe("EARS-08: Product image and fallback visual", () => {
    it("renders img with alt={product.name} and switches to fallback when image error fires", async () => {
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail();

      const img = await screen.findByRole("img", { name: "MacBook Pro 14" });
      expect(img).toHaveAttribute("src", SAMPLE_PRODUCT.imageUrl);

      fireEvent.error(img);

      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(screen.getByText("B")).toHaveAttribute("aria-hidden", "true");
    });

    it("renders category fallback visual directly when imageUrl is null", async () => {
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, imageUrl: null });
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail();

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(screen.getByText("B")).toHaveAttribute("aria-hidden", "true");
    });

    it("uppercases category fallback initial using the active locale (tr vs en)", async () => {
      mockedGetProductById.mockResolvedValueOnce({
        ...SAMPLE_PRODUCT,
        categoryName: "internet",
        imageUrl: null,
      });
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      const { unmount } = renderProductDetail();
      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getByText("İ")).toHaveAttribute("aria-hidden", "true");
      unmount();

      await i18n.changeLanguage("en");
      mockedGetProductById.mockResolvedValueOnce({
        ...SAMPLE_PRODUCT,
        categoryName: "internet",
        imageUrl: null,
      });
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail();
      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getByText("I")).toHaveAttribute("aria-hidden", "true");
    });
  });

  describe("EARS-09: Out of stock and inactive product handling", () => {
    it("shows Tükendi (not Satışta Değil) and disables controls in Turkish when active === true and availableQuantity === 0", async () => {
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, active: true, availableQuantity: 0 });
      mockedGetStockByProductId.mockResolvedValueOnce({
        id: null,
        productId: 1,
        availableQuantity: 0,
        reservedQuantity: 0,
      });

      renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getAllByText("Tükendi").length).toBeGreaterThanOrEqual(2);
      expect(screen.queryByText("Satışta Değil")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Adedi azalt" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Adedi artır" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Tükendi" })).toBeDisabled();
    });

    it("shows Out of Stock (not Unavailable) in English when active === true and availableQuantity === 0", async () => {
      await i18n.changeLanguage("en");
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, active: true, availableQuantity: 0 });
      mockedGetStockByProductId.mockResolvedValueOnce({
        id: null,
        productId: 1,
        availableQuantity: 0,
        reservedQuantity: 0,
      });

      renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getAllByText("Out of Stock").length).toBeGreaterThanOrEqual(2);
      expect(screen.queryByText("Unavailable")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Out of Stock" })).toBeDisabled();
    });

    it("shows Satışta Değil (not Tükendi) in Turkish and disables controls when product.active is false", async () => {
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, active: false });
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getAllByText("Satışta Değil").length).toBeGreaterThanOrEqual(2);
      expect(screen.queryByText("Tükendi")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Adedi azalt" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Adedi artır" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Satışta Değil" })).toBeDisabled();
    });

    it("shows Unavailable (not Out of Stock) in English and disables controls when product.active is false", async () => {
      await i18n.changeLanguage("en");
      mockedGetProductById.mockResolvedValueOnce({ ...SAMPLE_PRODUCT, active: false });
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getAllByText("Unavailable").length).toBeGreaterThanOrEqual(2);
      expect(screen.queryByText("Out of Stock")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Decrease quantity" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Unavailable" })).toBeDisabled();
    });
  });

  describe("EARS-10: Quantity selector bounds", () => {
    it("starts at 1 and enforces [1, 10] when stock >= 10", async () => {
      const user = userEvent.setup();
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce({
        ...SAMPLE_STOCK,
        availableQuantity: 25,
      });

      renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      const decreaseBtn = screen.getByRole("button", { name: "Adedi azalt" });
      const increaseBtn = screen.getByRole("button", { name: "Adedi artır" });

      expectQuantityReadout(1);
      expect(decreaseBtn).toBeDisabled();
      expect(increaseBtn).toBeEnabled();

      for (let step = 0; step < 9; step += 1) {
        await user.click(increaseBtn);
      }

      expectQuantityReadout(10);
      expect(increaseBtn).toBeDisabled();
      expect(decreaseBtn).toBeEnabled();

      await user.click(decreaseBtn);
      expectQuantityReadout(9);
      expect(increaseBtn).toBeEnabled();
    });

    it("enforces [1, stock] when stock < 10", async () => {
      const user = userEvent.setup();
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce({
        ...SAMPLE_STOCK,
        availableQuantity: 3,
      });

      renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      const decreaseBtn = screen.getByRole("button", { name: "Adedi azalt" });
      const increaseBtn = screen.getByRole("button", { name: "Adedi artır" });

      expect(decreaseBtn).toBeDisabled();
      await user.click(increaseBtn);
      await user.click(increaseBtn);

      expectQuantityReadout(3);
      expect(increaseBtn).toBeDisabled();
      expect(decreaseBtn).toBeEnabled();
    });
  });

  describe("EARS-11 & EARS-12: Authenticated customer add-to-cart and double-click guard", () => {
    it("sends exact { productId, quantity } payload without price/name, calls syncFromCart with returned CartResponse, shows toast, and blocks re-entrant clicks", async () => {
      const user = userEvent.setup();
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      let resolveCartRequest!: (cart: CartResponse) => void;
      mockedAddCartItem.mockImplementationOnce(
        () =>
          new Promise<CartResponse>((resolve) => {
            resolveCartRequest = resolve;
          }),
      );

      const { cartValue } = renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      const increaseBtn = screen.getByRole("button", { name: "Adedi artır" });
      await user.click(increaseBtn);
      await user.click(increaseBtn);
      expectQuantityReadout(3);

      const addButton = screen.getByRole("button", { name: "Sepete Ekle" });

      // Rapid double click while request is in-flight
      fireEvent.click(addButton);
      fireEvent.click(addButton);

      expect(mockedAddCartItem).toHaveBeenCalledTimes(1);
      const sentPayload = mockedAddCartItem.mock.calls[0]?.[0];
      expect(sentPayload).toEqual({ productId: 1, quantity: 3 });
      expect(Object.keys(sentPayload ?? {}).sort()).toEqual(["productId", "quantity"]);

      const pendingButton = screen.getByRole("button", { name: "Ekleniyor..." });
      expect(pendingButton).toBeDisabled();

      resolveCartRequest(SAMPLE_CART_RESPONSE);

      await waitFor(() => {
        expect(cartValue.syncFromCart).toHaveBeenCalledTimes(1);
        expect(cartValue.syncFromCart).toHaveBeenCalledWith(SAMPLE_CART_RESPONSE);
        expect(mockedToast.success).toHaveBeenCalledWith("MacBook Pro 14 sepete eklendi.");
      });
      expect(screen.getByRole("button", { name: "Sepete Ekle" })).toBeEnabled();
    });
  });

  describe("EARS-13: Add-to-cart error handling", () => {
    it("shows localized error toast and re-enables button on 400 and 500 errors", async () => {
      const user = userEvent.setup();
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);
      mockedAddCartItem
        .mockRejectedValueOnce(createAxiosError(400, "Yetersiz stok"))
        .mockRejectedValueOnce(createAxiosError(500, "Server exploded"));

      const { cartValue } = renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      const addButton = screen.getByRole("button", { name: "Sepete Ekle" });

      await user.click(addButton);
      await waitFor(() => {
        expect(mockedToast.error).toHaveBeenCalledWith("Yetersiz stok");
      });
      expect(cartValue.syncFromCart).not.toHaveBeenCalled();
      expect(addButton).toBeEnabled();

      await user.click(addButton);
      await waitFor(() => {
        expect(mockedToast.error).toHaveBeenCalledWith(
          "Sunucuda bir hata oluştu. Lütfen tekrar deneyin.",
        );
      });
      expect(addButton).toBeEnabled();
    });
  });

  describe("EARS-14: Guest redirect and ADMIN restriction", () => {
    it("shows info toast and redirects guest to /login with state.from on add-to-cart click", async () => {
      const user = userEvent.setup();
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail({ role: "GUEST" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      await user.click(screen.getByRole("button", { name: "Sepete Ekle" }));

      expect(mockedAddCartItem).not.toHaveBeenCalled();
      expect(mockedToast.info).toHaveBeenCalledWith(
        "Sepete ürün eklemek için giriş yapmalısınız.",
      );
      expect(await screen.findByTestId("login-page-url")).toHaveTextContent("/login");
      expect(screen.getByTestId("login-page-state")).toHaveTextContent(
        JSON.stringify({ from: "/products/1" }),
      );
    });

    it("disables purchase controls and displays admin notice for ADMIN users", async () => {
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail({ role: "ADMIN" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getByRole("button", { name: "Adedi azalt" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Adedi artır" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Sepete Ekle" })).toBeDisabled();
      expect(screen.getByRole("note")).toHaveTextContent(
        "Sepet işlemleri yalnızca müşteri hesapları için kullanılabilir.",
      );
    });

    it("disables quantity controls and Add to Cart without redirecting or submitting while auth is hydrating", async () => {
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail({ role: "GUEST", authLoading: true });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      const decreaseBtn = screen.getByRole("button", { name: "Adedi azalt" });
      const increaseBtn = screen.getByRole("button", { name: "Adedi artır" });
      const addButton = screen.getByRole("button", { name: "Sepete Ekle" });

      expect(decreaseBtn).toBeDisabled();
      expect(increaseBtn).toBeDisabled();
      expect(addButton).toBeDisabled();

      fireEvent.click(increaseBtn);
      fireEvent.click(addButton);

      expectQuantityReadout(1);
      expect(mockedAddCartItem).not.toHaveBeenCalled();
      expect(mockedToast.info).not.toHaveBeenCalled();
      expect(screen.queryByTestId("login-page")).not.toBeInTheDocument();
    });
  });

  describe("EARS-03: Back button navigation and safe fallback", () => {
    it("navigates back to previous history entry preserving filters when fromProducts state is true", async () => {
      const user = userEvent.setup();
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail({
        initialEntries: [
          "/products?category=Bilgisayar&minPrice=1000",
          { pathname: "/products/1", state: { fromProducts: true } },
        ],
        initialIndex: 1,
      });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      await user.click(screen.getByRole("button", { name: "Ürünlere Dön" }));

      expect(await screen.findByTestId("products-page-url")).toHaveTextContent(
        "/products?category=Bilgisayar&minPrice=1000",
      );
    });

    it("falls back safely to /products on direct URL entry without in-app history", async () => {
      const user = userEvent.setup();
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail({
        initialEntries: ["/products/1"],
      });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      await user.click(screen.getByRole("button", { name: "Ürünlere Dön" }));

      expect(await screen.findByTestId("products-page-url")).toHaveTextContent("/products");
    });
  });

  describe("EARS-04: Loading skeleton and AbortController cancellation", () => {
    it("displays role='status' skeleton while fetching and aborts in-flight GET calls on unmount", () => {
      let productSignal: AbortSignal | undefined;
      let stockSignal: AbortSignal | undefined;

      mockedGetProductById.mockImplementationOnce((_id, signal) => {
        productSignal = signal;
        return new Promise<Product>(() => {});
      });
      mockedGetStockByProductId.mockImplementationOnce((_id, signal) => {
        stockSignal = signal;
        return new Promise<StockResponse>(() => {});
      });

      const { unmount } = renderProductDetail();

      const status = screen.getByRole("status", { name: "Ürün detayları yükleniyor..." });
      expect(status).toBeInTheDocument();
      expect(productSignal).toBeInstanceOf(AbortSignal);
      expect(stockSignal).toBeInstanceOf(AbortSignal);
      expect(productSignal?.aborted).toBe(false);
      expect(stockSignal?.aborted).toBe(false);

      unmount();

      expect(productSignal?.aborted).toBe(true);
      expect(stockSignal?.aborted).toBe(true);
    });
  });

  describe("EARS-05: Invalid IDs and 404 Not Found screen", () => {
    it.each(["/products/abc", "/products/0", "/products/-5"])(
      "renders 404 screen for invalid route %s without calling product or stock APIs",
      (invalidPath) => {
        renderProductDetail({ initialEntries: [invalidPath] });

        expect(screen.getByRole("heading", { level: 1, name: "Ürün bulunamadı" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Ürünlere Göz At" })).toHaveAttribute(
          "href",
          "/products",
        );
        expect(mockedGetProductById).not.toHaveBeenCalled();
        expect(mockedGetStockByProductId).not.toHaveBeenCalled();
      },
    );

    it("renders 404 screen with Link to /products when getProductById returns 404", async () => {
      mockedGetProductById.mockRejectedValueOnce(createAxiosError(404, "Product not found"));
      mockedGetStockByProductId.mockResolvedValueOnce({
        id: null,
        productId: 999,
        availableQuantity: 0,
        reservedQuantity: 0,
      });

      renderProductDetail({ initialEntries: ["/products/999"] });

      expect(
        await screen.findByRole("heading", { level: 1, name: "Ürün bulunamadı" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Ürünlere Göz At" })).toHaveAttribute(
        "href",
        "/products",
      );
    });
  });

  describe("EARS-06: General API error state and retry", () => {
    it("renders role='alert' error state on 500 failure and loads product after clicking Retry", async () => {
      const user = userEvent.setup();
      mockedGetProductById
        .mockRejectedValueOnce(createAxiosError(500, "Internal Server Error"))
        .mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId
        .mockResolvedValueOnce(SAMPLE_STOCK)
        .mockResolvedValueOnce(SAMPLE_STOCK);

      renderProductDetail();

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Ürün yüklenemedi");
      expect(alert).toHaveTextContent("Sunucuda bir hata oluştu. Lütfen tekrar deneyin.");

      await user.click(screen.getByRole("button", { name: "Tekrar Dene" }));

      expect(await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" })).toBeInTheDocument();
      expect(mockedGetProductById).toHaveBeenCalledTimes(2);
    });
  });

  describe("EARS-16 & EARS-17: Accessibility attributes and tr/en i18n parity", () => {
    it("applies accessible labels, group semantics, and aria-hidden on decorative SVGs", async () => {
      mockedGetProductById.mockResolvedValueOnce(SAMPLE_PRODUCT);
      mockedGetStockByProductId.mockResolvedValueOnce(SAMPLE_STOCK);

      const { container } = renderProductDetail({ role: "CUSTOMER" });

      await screen.findByRole("heading", { level: 1, name: "MacBook Pro 14" });
      expect(screen.getByRole("group", { name: "Adet" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Adedi azalt" })).toHaveAttribute(
        "aria-label",
        "Adedi azalt",
      );
      expect(screen.getByRole("button", { name: "Adedi artır" })).toHaveAttribute(
        "aria-label",
        "Adedi artır",
      );
      const quantityStatus = screen.getByRole("status");
      expect(quantityStatus).toHaveAttribute("aria-live", "polite");
      expect(quantityStatus).toHaveAttribute("aria-atomic", "true");
      expect(quantityStatus).toHaveTextContent("Seçili adet: 1");
      expect(within(quantityStatus).getByText("1")).toHaveAttribute("aria-hidden", "true");

      const svgs = container.querySelectorAll("svg");
      expect(svgs.length).toBeGreaterThan(0);
      svgs.forEach((svg) => {
        expect(svg).toHaveAttribute("aria-hidden", "true");
      });
    });

    it("maintains full key and interpolation placeholder parity between tr and en productDetail resources", () => {
      const trBundle = i18n.getResourceBundle("tr", "translation") as {
        productDetail?: Record<string, string>;
      };
      const enBundle = i18n.getResourceBundle("en", "translation") as {
        productDetail?: Record<string, string>;
      };

      expect(trBundle.productDetail).toBeDefined();
      expect(enBundle.productDetail).toBeDefined();

      const trDetail = trBundle.productDetail ?? {};
      const enDetail = enBundle.productDetail ?? {};
      const trKeys = Object.keys(trDetail).sort();
      const enKeys = Object.keys(enDetail).sort();

      expect(trKeys.length).toBeGreaterThan(0);
      expect(trKeys).toEqual(enKeys);

      const placeholderRegex = /\{\{[^}]+\}\}/g;
      for (const key of trKeys) {
        expect(trDetail[key]?.trim().length).toBeGreaterThan(0);
        expect(enDetail[key]?.trim().length).toBeGreaterThan(0);

        const trPlaceholders = (trDetail[key].match(placeholderRegex) ?? []).sort();
        const enPlaceholders = (enDetail[key].match(placeholderRegex) ?? []).sort();
        expect(trPlaceholders).toEqual(enPlaceholders);
      }
    });

    it("maintains full recursive tr/en key and placeholder parity across Phase 1 and Phase 2 bundles", () => {
      function flattenEntries(
        node: Record<string, unknown>,
        prefix = "",
      ): Record<string, string> {
        const result: Record<string, string> = {};
        for (const [key, value] of Object.entries(node)) {
          const fullKey = prefix ? `${prefix}.${key}` : key;
          if (typeof value === "string") {
            result[fullKey] = value;
          } else if (value && typeof value === "object") {
            Object.assign(result, flattenEntries(value as Record<string, unknown>, fullKey));
          }
        }
        return result;
      }

      const trFlat = flattenEntries(
        i18n.getResourceBundle("tr", "translation") as Record<string, unknown>,
      );
      const enFlat = flattenEntries(
        i18n.getResourceBundle("en", "translation") as Record<string, unknown>,
      );

      const trKeys = Object.keys(trFlat).sort();
      const enKeys = Object.keys(enFlat).sort();

      expect(trKeys).toEqual(enKeys);

      const placeholderRegex = /\{\{[^}]+\}\}/g;
      for (const key of trKeys) {
        expect(trFlat[key].trim().length, `tr.${key}`).toBeGreaterThan(0);
        expect(enFlat[key].trim().length, `en.${key}`).toBeGreaterThan(0);
        const trPlaceholders = (trFlat[key].match(placeholderRegex) ?? []).sort();
        const enPlaceholders = (enFlat[key].match(placeholderRegex) ?? []).sort();
        expect(trPlaceholders, key).toEqual(enPlaceholders);
      }
    });
  });
});

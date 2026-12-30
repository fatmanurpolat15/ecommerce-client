import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../context/authContextValue";
import type { AuthContextValue } from "../context/authContextValue";
import { CartContext } from "../context/cartContextValue";
import type { CartContextValue } from "../context/cartContextValue";
import i18n from "../i18n";
import type { User } from "../types/api";
import Navbar from "./Navbar";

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

function createCartValue(overrides: Partial<CartContextValue> = {}): CartContextValue {
  return {
    itemCount: 0,
    syncFromCart: vi.fn(),
    refreshCartCount: vi.fn().mockResolvedValue(undefined),
    resetCartCount: vi.fn(),
    ...overrides,
  };
}

function PathProbe() {
  const location = useLocation();
  return <span data-testid="current-path">{location.pathname}</span>;
}

function renderNavbar(
  authOverrides: Partial<AuthContextValue> = {},
  initialPath = "/products",
  cartOverrides: Partial<CartContextValue> = {},
) {
  const authValue = createAuthValue(authOverrides);
  const cartValue = createCartValue(cartOverrides);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={authValue}>
        <CartContext.Provider value={cartValue}>
          <MemoryRouter initialEntries={[initialPath]}>
            <Navbar />
            <Routes>
              <Route path="*" element={<PathProbe />} />
            </Routes>
          </MemoryRouter>
        </CartContext.Provider>
      </AuthContext.Provider>
    </I18nextProvider>,
  );

  return { ...view, authValue, cartValue };
}

describe("Navbar", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("tr");
  });

  it("renders guest menu (Products + Login) and navigates to /login on click", async () => {
    const user = userEvent.setup();
    renderNavbar({ token: null, user: null, loading: false });

    expect(screen.getByRole("link", { name: "Ürünler" })).toHaveAttribute("href", "/products");
    expect(screen.queryByRole("link", { name: "Sepet" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kategoriler" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Menüyü aç" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Giriş Yap" }));
    expect(screen.getByTestId("current-path")).toHaveTextContent("/login");
  });

  it("prevents role-menu flash while session is loading (renders only Products)", () => {
    renderNavbar({ token: "pending-jwt", user: null, loading: true });

    expect(screen.getByRole("link", { name: "Ürünler" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sepet" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Siparişlerim" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kategoriler" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kullanıcılar" })).not.toBeInTheDocument();
  });

  it("renders CUSTOMER links and localized profile aria-label", () => {
    renderNavbar({ token: "customer-jwt", user: CUSTOMER_USER, loading: false });

    expect(screen.getByRole("link", { name: "Ürünler" })).toHaveAttribute("href", "/products");
    expect(screen.getByRole("link", { name: "Sepet" })).toHaveAttribute("href", "/cart");
    expect(screen.getByRole("link", { name: "Siparişlerim" })).toHaveAttribute("href", "/orders");
    expect(screen.queryByRole("link", { name: "Kategoriler" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kullanıcılar" })).not.toBeInTheDocument();

    const profileLink = screen.getByRole("link", { name: "Profil sayfasına git" });
    expect(profileLink).toHaveAttribute("href", "/profile");
    expect(profileLink).toHaveTextContent("E");
  });

  it("renders all ADMIN navigation links and hides CUSTOMER links", () => {
    renderNavbar({ token: "admin-jwt", user: ADMIN_USER, loading: false, isAdmin: true });

    expect(screen.getByRole("link", { name: "Ürünler" })).toHaveAttribute("href", "/products");
    expect(screen.getByRole("link", { name: "Kategoriler" })).toHaveAttribute("href", "/categories");
    expect(screen.getByRole("link", { name: "Siparişler" })).toHaveAttribute("href", "/admin/orders");
    expect(screen.getByRole("link", { name: "Ödemeler" })).toHaveAttribute("href", "/admin/payments");
    expect(screen.getByRole("link", { name: "Stok" })).toHaveAttribute("href", "/stocks");
    expect(screen.getByRole("link", { name: "Kullanıcılar" })).toHaveAttribute("href", "/users");
    expect(screen.queryByRole("link", { name: "Sepet" })).not.toBeInTheDocument();
  });

  it("opens mobile menu with localized aria-label and closes it on Escape", async () => {
    const user = userEvent.setup();
    renderNavbar({ token: "customer-jwt", user: CUSTOMER_USER, loading: false });

    const menuButton = screen.getByRole("button", { name: "Menüyü aç" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById("mobile-menu")).toBeNull();

    await user.click(menuButton);

    expect(screen.getByRole("button", { name: "Menüyü kapat" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    const mobileMenu = document.getElementById("mobile-menu");
    expect(mobileMenu).not.toBeNull();
    expect(within(mobileMenu!).getByRole("link", { name: "Sepet" })).toHaveAttribute("href", "/cart");

    fireEvent.keyDown(window, { key: "Escape" });

    expect(document.getElementById("mobile-menu")).toBeNull();
    expect(screen.getByRole("button", { name: "Menüyü aç" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("closes mobile menu, awaits logout(), and navigates to /products", async () => {
    const user = userEvent.setup();
    let resolveLogout!: () => void;
    const logoutMock = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveLogout = resolve;
        }),
    );

    renderNavbar(
      { token: "customer-jwt", user: CUSTOMER_USER, loading: false, logout: logoutMock },
      "/profile",
    );

    await user.click(screen.getByRole("button", { name: "Menüyü aç" }));
    const mobileMenu = document.getElementById("mobile-menu")!;
    await user.click(within(mobileMenu).getByRole("button", { name: "Çıkış Yap" }));

    expect(document.getElementById("mobile-menu")).toBeNull();
    expect(logoutMock).toHaveBeenCalledTimes(1);
    // Navigation must wait until logout() resolves
    expect(screen.getByTestId("current-path")).toHaveTextContent("/profile");

    resolveLogout();

    await waitFor(() => {
      expect(screen.getByTestId("current-path")).toHaveTextContent("/products");
    });
  });

  it("switches tr/en via LanguageSwitcher with aria-pressed and falls back to tr for unsupported locales", async () => {
    const user = userEvent.setup();
    renderNavbar({ token: "customer-jwt", user: CUSTOMER_USER, loading: false });

    const trBtn = screen.getByRole("button", { name: "TR" });
    const enBtn = screen.getByRole("button", { name: "EN" });
    expect(trBtn).toHaveAttribute("aria-pressed", "true");
    expect(enBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(enBtn);
    expect(enBtn).toHaveAttribute("aria-pressed", "true");
    expect(trBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("link", { name: "Products" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cart" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Orders" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to profile" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();

    await act(async () => {
      await i18n.changeLanguage("fr");
    });
    expect(screen.getByRole("link", { name: "Ürünler" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Menüyü aç" })).toBeInTheDocument();
  });

  describe("Cart counter badge (FR-017, FR-018)", () => {
    it("displays live count badge and cartWithCount aria-label on desktop and mobile links when CUSTOMER has items", async () => {
      const user = userEvent.setup();
      renderNavbar(
        { token: "customer-jwt", user: CUSTOMER_USER, loading: false },
        "/products",
        { itemCount: 3 },
      );

      const desktopCartLink = screen.getByRole("link", { name: "Sepet (3 ürün)" });
      expect(desktopCartLink).toHaveAttribute("href", "/cart");
      expect(within(desktopCartLink).getByText("3")).toHaveAttribute("aria-hidden", "true");

      await user.click(screen.getByRole("button", { name: "Menüyü aç" }));
      const mobileMenu = document.getElementById("mobile-menu")!;
      const mobileCartLink = within(mobileMenu).getByRole("link", { name: "Sepet (3 ürün)" });
      expect(mobileCartLink).toHaveAttribute("href", "/cart");
      expect(within(mobileCartLink).getByText("3")).toHaveAttribute("aria-hidden", "true");

      await act(async () => {
        await i18n.changeLanguage("en");
      });
      expect(screen.getAllByRole("link", { name: "Cart (3 items)" })).toHaveLength(2);
    });

    it("caps displayed badge text at 99+ while preserving exact count in aria-label", () => {
      renderNavbar(
        { token: "customer-jwt", user: CUSTOMER_USER, loading: false },
        "/products",
        { itemCount: 120 },
      );

      const cartLink = screen.getByRole("link", { name: "Sepet (120 ürün)" });
      expect(within(cartLink).getByText("99+")).toHaveAttribute("aria-hidden", "true");
    });

    it("hides the cart count badge when CUSTOMER itemCount is 0", async () => {
      const user = userEvent.setup();
      renderNavbar(
        { token: "customer-jwt", user: CUSTOMER_USER, loading: false },
        "/products",
        { itemCount: 0 },
      );

      const desktopCartLink = screen.getByRole("link", { name: "Sepet" });
      expect(desktopCartLink).not.toHaveAttribute("aria-label");
      expect(within(desktopCartLink).queryByText("0")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Menüyü aç" }));
      const mobileMenu = document.getElementById("mobile-menu")!;
      const mobileCartLink = within(mobileMenu).getByRole("link", { name: "Sepet" });
      expect(mobileCartLink).not.toHaveAttribute("aria-label");
      expect(within(mobileCartLink).queryByText("0")).not.toBeInTheDocument();
    });

    it("never displays a cart link or badge for ADMIN or guests even if itemCount > 0", () => {
      const adminView = renderNavbar(
        { token: "admin-jwt", user: ADMIN_USER, loading: false, isAdmin: true },
        "/products",
        { itemCount: 5 },
      );
      expect(screen.queryByRole("link", { name: /Sepet/i })).not.toBeInTheDocument();
      expect(screen.queryByText("5")).not.toBeInTheDocument();
      adminView.unmount();

      renderNavbar(
        { token: null, user: null, loading: false },
        "/products",
        { itemCount: 5 },
      );
      expect(screen.queryByRole("link", { name: /Sepet/i })).not.toBeInTheDocument();
      expect(screen.queryByText("5")).not.toBeInTheDocument();
    });
  });
});

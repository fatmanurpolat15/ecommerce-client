import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { InitialEntry } from "react-router-dom";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../context/authContextValue";
import type { AuthContextValue } from "../context/authContextValue";
import i18n from "../i18n";
import type { User } from "../types/api";
import Login from "./Login";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockedToast = vi.mocked(toast);

const CUSTOMER_USER: User = {
  id: 10,
  email: "user@example.com",
  name: "Shopper One",
  role: "CUSTOMER",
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

function createAxiosStatusError(status: number, message: string): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: {
      status,
      message,
      timestamp: "2026-12-07T00:00:00Z",
    },
  });
}

function RouteProbe({ testId }: { testId: string }) {
  const location = useLocation();
  return (
    <div data-testid={testId}>
      <span data-testid={`${testId}-url`}>{`${location.pathname}${location.search}`}</span>
    </div>
  );
}

interface RenderLoginOptions {
  initialEntry?: InitialEntry;
  authOverrides?: Partial<AuthContextValue>;
}

function renderLogin({ initialEntry = "/login", authOverrides = {} }: RenderLoginOptions = {}) {
  const authValue = createAuthValue(authOverrides);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/products" element={<RouteProbe testId="products-probe" />} />
            <Route path="/cart" element={<RouteProbe testId="cart-probe" />} />
            <Route path="/register" element={<RouteProbe testId="register-probe" />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </I18nextProvider>,
  );

  return { ...view, authValue };
}

describe("Login Page", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("tr");
  });

  it("validates email and password locally without calling login and clears errors on edit", async () => {
    const user = userEvent.setup();
    const { authValue } = renderLogin();

    await user.click(screen.getByRole("button", { name: "Giriş Yap" }));

    expect(screen.getByText("Email gerekli")).toBeInTheDocument();
    expect(screen.getByText("Şifre gerekli")).toBeInTheDocument();
    expect(authValue.login).not.toHaveBeenCalled();

    const emailInput = screen.getByLabelText("Email");
    const passwordInput = screen.getByLabelText("Şifre");

    await user.type(emailInput, "not-an-email");
    expect(screen.queryByText("Email gerekli")).not.toBeInTheDocument();

    await user.type(passwordInput, "pass123");
    expect(screen.queryByText("Şifre gerekli")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Giriş Yap" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Geçerli bir email girin");
    expect(authValue.login).not.toHaveBeenCalled();
  });

  it("normalizes email, locks re-entrant double submit, and redirects to safe relative state.from", async () => {
    const user = userEvent.setup();
    let resolveLogin!: () => void;
    const loginMock = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveLogin = resolve;
        }),
    );

    renderLogin({
      initialEntry: { pathname: "/login", state: { from: "/cart?promo=vip" } },
      authOverrides: { login: loginMock },
    });

    await user.type(screen.getByLabelText("Email"), "  USER@Example.COM  ");
    await user.type(screen.getByLabelText("Şifre"), "Secret1!");

    const form = screen.getByRole("button", { name: "Giriş Yap" }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(loginMock).toHaveBeenCalledTimes(1);
    expect(loginMock).toHaveBeenCalledWith("user@example.com", "Secret1!");
    expect(screen.getByRole("button", { name: "Yükleniyor..." })).toBeDisabled();

    resolveLogin();

    expect(await screen.findByTestId("cart-probe-url")).toHaveTextContent("/cart?promo=vip");
  });

  it.each(["//evil.example", "https://evil.example/phish", "javascript:alert(1)"])(
    "ignores unsafe redirect target %s and falls back to /products",
    async (unsafeFrom) => {
      const user = userEvent.setup();
      const loginMock = vi.fn().mockResolvedValue(undefined);

      renderLogin({
        initialEntry: { pathname: "/login", state: { from: unsafeFrom } },
        authOverrides: { login: loginMock },
      });

      await user.type(screen.getByLabelText("Email"), "user@example.com");
      await user.type(screen.getByLabelText("Şifre"), "Secret1!");
      await user.click(screen.getByRole("button", { name: "Giriş Yap" }));

      expect(await screen.findByTestId("products-probe-url")).toHaveTextContent("/products");
    },
  );

  it("displays registration banner from state.registered and dismisses it on submit", async () => {
    const user = userEvent.setup();
    renderLogin({
      initialEntry: { pathname: "/login", state: { registered: true } },
    });

    expect(
      screen.getByText("Kayıt başarılı! Giriş sayfasına yönlendiriliyorsunuz..."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Giriş Yap" }));

    expect(
      screen.queryByText("Kayıt başarılı! Giriş sayfasına yönlendiriliyorsunuz..."),
    ).not.toBeInTheDocument();
  });

  it("shows localized errorEmailPassword toast on 401 and re-enables submit button", async () => {
    const user = userEvent.setup();
    const loginMock = vi
      .fn()
      .mockRejectedValueOnce(createAxiosStatusError(401, "Bad credentials"));

    renderLogin({ authOverrides: { login: loginMock } });

    await user.type(screen.getByLabelText("Email"), "user@example.com");
    await user.type(screen.getByLabelText("Şifre"), "WrongPass1!");
    await user.click(screen.getByRole("button", { name: "Giriş Yap" }));

    await waitFor(() => {
      expect(mockedToast.error).toHaveBeenCalledWith("Email veya şifre hatalı");
    });
    expect(screen.getByRole("button", { name: "Giriş Yap" })).toBeEnabled();
  });

  it("redirects confirmed sessions (token && user) to safe state.from and stays when user is null", () => {
    const { unmount } = renderLogin({
      authOverrides: { token: "unverified-jwt", user: null },
    });
    expect(screen.getByRole("heading", { level: 1, name: "Giriş Yap" })).toBeInTheDocument();
    unmount();

    renderLogin({
      initialEntry: { pathname: "/login", state: { from: "/cart" } },
      authOverrides: { token: "verified-jwt", user: CUSTOMER_USER },
    });
    expect(screen.getByTestId("cart-probe-url")).toHaveTextContent("/cart");
  });

  it("provides AuthLayout brand link to /products and switches tr/en labels with LanguageSwitcher", async () => {
    const user = userEvent.setup();
    renderLogin();

    const trButton = screen.getByRole("button", { name: "TR" });
    const enButton = screen.getByRole("button", { name: "EN" });
    expect(trButton).toHaveAttribute("aria-pressed", "true");
    expect(enButton).toHaveAttribute("aria-pressed", "false");

    await user.click(enButton);
    expect(enButton).toHaveAttribute("aria-pressed", "true");
    expect(trButton).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("heading", { level: 1, name: "Login" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();

    const brandLink = screen.getByRole("link", { name: "Back to product catalog" });
    expect(brandLink).toHaveAttribute("href", "/products");
    await user.click(brandLink);
    expect(await screen.findByTestId("products-probe-url")).toHaveTextContent("/products");
  });
});

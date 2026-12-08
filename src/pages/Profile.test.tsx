import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../context/authContextValue";
import type { AuthContextValue } from "../context/authContextValue";
import i18n from "../i18n";
import type { User } from "../types/api";
import Profile from "./Profile";

const CUSTOMER_USER: User = {
  id: 10,
  email: "customer@example.com",
  name: "Deniz Arslan",
  role: "CUSTOMER",
};

const ADMIN_USER: User = {
  id: 99,
  email: "admin@example.com",
  name: "Mert Kaya",
  role: "ADMIN",
};

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    token: "jwt",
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

function renderProfile(authOverrides: Partial<AuthContextValue> = {}) {
  const authValue = createAuthValue(authOverrides);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter>
          <Profile />
        </MemoryRouter>
      </AuthContext.Provider>
    </I18nextProvider>,
  );
  return { ...view, authValue };
}

describe("Profile Page", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("tr");
  });

  it("renders loading skeleton with role='status' while auth session is loading", () => {
    renderProfile({ loading: true, user: null });

    const status = screen.getByRole("status", { name: "Yükleniyor..." });
    expect(status).toBeInTheDocument();
  });

  it("renders retryable role='alert' error panel on transient sessionError and invokes retrySession", async () => {
    const user = userEvent.setup();
    const retrySession = vi.fn();

    renderProfile({
      loading: false,
      user: null,
      sessionError: { code: "NETWORK_ERROR", message: "Offline" },
      retrySession,
    });

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Oturum doğrulanamadı");
    expect(alert).toHaveTextContent("Sunucuya bağlanılamadı. Bağlantınızı kontrol edin.");

    await user.click(screen.getByRole("button", { name: "Tekrar Dene" }));
    expect(retrySession).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when user is null without loading or sessionError", () => {
    const { container } = renderProfile({ loading: false, user: null, sessionError: null });
    expect(container).toBeEmptyDOMElement();
  });

  it("renders CUSTOMER identity details and customer-only shortcuts (/cart, /orders, /addresses)", () => {
    renderProfile({ user: CUSTOMER_USER, isAdmin: false });

    expect(screen.getByRole("heading", { level: 1, name: "Profil" })).toBeInTheDocument();
    expect(screen.getByText("D")).toBeInTheDocument();
    expect(screen.getByText("Deniz Arslan")).toBeInTheDocument();
    expect(screen.getAllByText("customer@example.com").length).toBeGreaterThanOrEqual(2);

    expect(screen.getByRole("link", { name: "Sepet" })).toHaveAttribute("href", "/cart");
    expect(screen.getByRole("link", { name: "Siparişlerim" })).toHaveAttribute("href", "/orders");
    expect(screen.getByRole("link", { name: "Adresler" })).toHaveAttribute("href", "/addresses");

    expect(screen.queryByRole("link", { name: "Kategoriler" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kullanıcılar" })).not.toBeInTheDocument();
  });

  it("renders ADMIN identity details and all five admin shortcuts including /categories", () => {
    renderProfile({ user: ADMIN_USER, isAdmin: true });

    expect(screen.getByText("M")).toBeInTheDocument();
    expect(screen.getByText("Mert Kaya")).toBeInTheDocument();
    expect(screen.getAllByText("admin@example.com").length).toBeGreaterThanOrEqual(2);

    expect(screen.getByRole("link", { name: "Kategoriler" })).toHaveAttribute("href", "/categories");
    expect(screen.getByRole("link", { name: "Siparişler" })).toHaveAttribute("href", "/admin/orders");
    expect(screen.getByRole("link", { name: "Ödemeler" })).toHaveAttribute("href", "/admin/payments");
    expect(screen.getByRole("link", { name: "Stok" })).toHaveAttribute("href", "/stocks");
    expect(screen.getByRole("link", { name: "Kullanıcılar" })).toHaveAttribute("href", "/users");

    expect(screen.queryByRole("link", { name: "Sepet" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Adresler" })).not.toBeInTheDocument();
  });
});

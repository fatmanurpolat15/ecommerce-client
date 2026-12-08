import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../context/authContextValue";
import type { AuthContextValue } from "../context/authContextValue";
import i18n from "../i18n";
import type { User, UserRole } from "../types/api";
import { ProtectedRoute } from "./ProtectedRoute";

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

function RouteProbe({ testId }: { testId: string }) {
  const location = useLocation();
  return (
    <div data-testid={testId}>
      <span data-testid={`${testId}-url`}>{`${location.pathname}${location.search}`}</span>
      <span data-testid={`${testId}-state`}>{JSON.stringify(location.state)}</span>
    </div>
  );
}

interface RenderProtectedOptions {
  initialPath?: string;
  routePath?: string;
  allowedRoles?: UserRole[];
  authOverrides?: Partial<AuthContextValue>;
}

function renderProtectedRoute({
  initialPath = "/protected",
  routePath = "/protected",
  allowedRoles,
  authOverrides = {},
}: RenderProtectedOptions = {}) {
  const authValue = createAuthValue(authOverrides);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              path={routePath}
              element={
                <ProtectedRoute allowedRoles={allowedRoles}>
                  <div data-testid="protected-content">Secret Area</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<RouteProbe testId="login-probe" />} />
            <Route path="/products" element={<RouteProbe testId="products-probe" />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </I18nextProvider>,
  );

  return { ...view, authValue };
}

describe("ProtectedRoute", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("tr");
  });

  it("renders FullScreenLoader with role='status' while auth is loading and hides children", () => {
    renderProtectedRoute({
      authOverrides: { token: "jwt", loading: true, user: null },
    });

    expect(screen.getByRole("status")).toHaveTextContent("Yükleniyor...");
    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
  });

  it("redirects guests (!token) to /login preserving pathname + search in state.from", () => {
    renderProtectedRoute({
      initialPath: "/cart?coupon=SAVE10",
      routePath: "/cart",
      allowedRoles: ["CUSTOMER"],
      authOverrides: { token: null, user: null, loading: false },
    });

    expect(screen.getByTestId("login-probe-url")).toHaveTextContent("/login");
    expect(screen.getByTestId("login-probe-state")).toHaveTextContent(
      JSON.stringify({ from: "/cart?coupon=SAVE10" }),
    );
    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
  });

  it("renders accessible role='alert' Retry + Logout panel on transient sessionError without leaking children", async () => {
    const user = userEvent.setup();
    const retrySession = vi.fn();
    const logout = vi.fn().mockResolvedValue(undefined);

    renderProtectedRoute({
      allowedRoles: ["CUSTOMER"],
      authOverrides: {
        token: "jwt",
        user: null,
        loading: false,
        sessionError: { code: "SERVER_ERROR", status: 503, message: "Service unavailable" },
        retrySession,
        logout,
      },
    });

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Oturum doğrulanamadı");
    expect(alert).toHaveTextContent("Sunucuda bir hata oluştu. Lütfen tekrar deneyin.");
    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tekrar Dene" }));
    expect(retrySession).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Çıkış Yap" }));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("fails closed and redirects to /login when token exists but user is null without sessionError", () => {
    renderProtectedRoute({
      initialPath: "/orders",
      routePath: "/orders",
      allowedRoles: ["CUSTOMER"],
      authOverrides: { token: "stale-jwt", user: null, loading: false, sessionError: null },
    });

    expect(screen.getByTestId("login-probe-url")).toHaveTextContent("/login");
    expect(screen.getByTestId("login-probe-state")).toHaveTextContent(
      JSON.stringify({ from: "/orders" }),
    );
    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
  });

  it.each(["/cart", "/orders", "/addresses"])(
    "blocks ADMIN on CUSTOMER-only route %s with localized errorForbidden toast and /products redirect",
    async (customerPath) => {
      renderProtectedRoute({
        initialPath: customerPath,
        routePath: customerPath,
        allowedRoles: ["CUSTOMER"],
        authOverrides: { token: "admin-jwt", user: ADMIN_USER, isAdmin: true },
      });

      expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
      expect(await screen.findByTestId("products-probe-url")).toHaveTextContent("/products");
      await waitFor(() => {
        expect(mockedToast.error).toHaveBeenCalledTimes(1);
        expect(mockedToast.error).toHaveBeenCalledWith("Bu sayfaya erişim yetkiniz yok.");
      });
    },
  );

  it("blocks CUSTOMER on ADMIN-only routes with localized errorForbidden toast and /products redirect", async () => {
    renderProtectedRoute({
      initialPath: "/categories",
      routePath: "/categories",
      allowedRoles: ["ADMIN"],
      authOverrides: { token: "customer-jwt", user: CUSTOMER_USER, isAdmin: false },
    });

    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
    expect(await screen.findByTestId("products-probe-url")).toHaveTextContent("/products");
    expect(mockedToast.error).toHaveBeenCalledTimes(1);
    expect(mockedToast.error).toHaveBeenCalledWith("Bu sayfaya erişim yetkiniz yok.");
  });

  it("renders children for matching roles and for any authenticated user when allowedRoles is omitted", () => {
    const first = renderProtectedRoute({
      allowedRoles: ["CUSTOMER"],
      authOverrides: { token: "customer-jwt", user: CUSTOMER_USER },
    });
    expect(screen.getByTestId("protected-content")).toBeInTheDocument();
    first.unmount();

    const second = renderProtectedRoute({
      allowedRoles: ["ADMIN"],
      authOverrides: { token: "admin-jwt", user: ADMIN_USER, isAdmin: true },
    });
    expect(screen.getByTestId("protected-content")).toBeInTheDocument();
    second.unmount();

    renderProtectedRoute({
      authOverrides: { token: "admin-jwt", user: ADMIN_USER, isAdmin: true },
    });
    expect(screen.getByTestId("protected-content")).toBeInTheDocument();
  });
});

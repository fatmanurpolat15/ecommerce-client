import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../context/authContextValue";
import type { AuthContextValue } from "../context/authContextValue";
import i18n from "../i18n";
import type { User } from "../types/api";
import Register from "./Register";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockedToast = vi.mocked(toast);

const CUSTOMER_USER: User = {
  id: 1,
  email: "ada@example.com",
  name: "Ada Lovelace",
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
      <span data-testid={`${testId}-path`}>{location.pathname}</span>
      <span data-testid={`${testId}-state`}>{JSON.stringify(location.state)}</span>
    </div>
  );
}

function renderRegister(authOverrides: Partial<AuthContextValue> = {}) {
  const authValue = createAuthValue(authOverrides);
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={["/register"]}>
          <Routes>
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<RouteProbe testId="login-probe" />} />
            <Route path="/products" element={<RouteProbe testId="products-probe" />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </I18nextProvider>,
  );

  return { ...view, authValue };
}

describe("Register Page", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("tr");
  });

  it("updates live password checklist (including 6–72 bounds) and toggles password visibility aria-label", async () => {
    const user = userEvent.setup();
    renderRegister();

    const passwordInput = screen.getByLabelText("Şifre");
    const lengthRule = screen.getByText("6–72 karakter");
    const upperRule = screen.getByText("Bir büyük harf");
    const numberRule = screen.getByText("Bir sayı");
    const specialRule = screen.getByText("Bir özel karakter (* _ # gibi)");

    expect(lengthRule).toHaveClass("text-slate-500");
    expect(upperRule).toHaveClass("text-slate-500");
    expect(numberRule).toHaveClass("text-slate-500");
    expect(specialRule).toHaveClass("text-slate-500");

    fireEvent.change(passwordInput, { target: { value: "Ab1!xy" } });
    expect(lengthRule).toHaveClass("text-green-400");
    expect(upperRule).toHaveClass("text-green-400");
    expect(numberRule).toHaveClass("text-green-400");
    expect(specialRule).toHaveClass("text-green-400");

    // Exceeds 72 characters -> length rule turns unmet
    fireEvent.change(passwordInput, { target: { value: `Ab1!${"a".repeat(69)}` } });
    expect(lengthRule).toHaveClass("text-slate-500");

    // Password toggle aria-label and input type
    const toggleBtn = screen.getByRole("button", { name: "Şifreyi göster" });
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Şifreyi gizle" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Şifreyi gizle" }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("shows inline role='alert' errors for empty fields and >72-char password and clears errors on edit", async () => {
    const user = userEvent.setup();
    const { authValue } = renderRegister();

    await user.click(screen.getByRole("button", { name: "Kayıt Ol" }));

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(4);
    expect(screen.getByText("Ad gerekli")).toBeInTheDocument();
    expect(screen.getByText("Soyad gerekli")).toBeInTheDocument();
    expect(screen.getByText("Email gerekli")).toBeInTheDocument();
    expect(screen.getByText("Şifre gerekli")).toBeInTheDocument();
    expect(authValue.register).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Ad"), "Ada");
    expect(screen.queryByText("Ad gerekli")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Soyad"), "Lovelace");
    expect(screen.queryByText("Soyad gerekli")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    expect(screen.queryByText("Email gerekli")).not.toBeInTheDocument();

    // >72 chars triggers passwordLong error
    fireEvent.change(screen.getByLabelText("Şifre"), {
      target: { value: `Ab1!${"x".repeat(69)}` },
    });
    await user.click(screen.getByRole("button", { name: "Kayıt Ol" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Şifre en fazla 72 karakter olmalı");
    expect(authValue.register).not.toHaveBeenCalled();
  });

  it("submits normalized lowercase email + full name, blocks re-entrant double submit, and redirects to /login with state.registered", async () => {
    const user = userEvent.setup();
    let resolveRegister!: () => void;
    const registerMock = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveRegister = resolve;
        }),
    );

    renderRegister({ register: registerMock });

    await user.type(screen.getByLabelText("Ad"), "  Ada ");
    await user.type(screen.getByLabelText("Soyad"), " Lovelace  ");
    await user.type(screen.getByLabelText("Email"), "  ADA@Example.COM  ");
    await user.type(screen.getByLabelText("Şifre"), "Secret1!");

    const form = screen.getByRole("button", { name: "Kayıt Ol" }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(registerMock).toHaveBeenCalledTimes(1);
    expect(registerMock).toHaveBeenCalledWith("ada@example.com", "Secret1!", "Ada Lovelace");
    expect(screen.getByRole("button", { name: "Yükleniyor..." })).toBeDisabled();

    resolveRegister();

    expect(await screen.findByTestId("login-probe-path")).toHaveTextContent("/login");
    expect(screen.getByTestId("login-probe-state")).toHaveTextContent(
      JSON.stringify({ registered: true }),
    );
  });

  it("shows localized 409 conflict toast on duplicate email and unlocks submit button", async () => {
    const user = userEvent.setup();
    const registerMock = vi
      .fn()
      .mockRejectedValueOnce(createAxiosStatusError(409, "Email already registered"));

    renderRegister({ register: registerMock });

    await user.type(screen.getByLabelText("Ad"), "Ada");
    await user.type(screen.getByLabelText("Soyad"), "Lovelace");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Şifre"), "Secret1!");
    await user.click(screen.getByRole("button", { name: "Kayıt Ol" }));

    await waitFor(() => {
      expect(mockedToast.error).toHaveBeenCalledWith("Bu email zaten kayıtlı");
    });
    expect(screen.getByRole("button", { name: "Kayıt Ol" })).toBeEnabled();
  });

  it("redirects authenticated users only when both token and user are present", () => {
    const { unmount } = renderRegister({ token: "pending-jwt", user: null });
    expect(screen.getByRole("heading", { level: 1, name: "Kayıt Ol" })).toBeInTheDocument();
    expect(screen.queryByTestId("products-probe")).not.toBeInTheDocument();
    unmount();

    renderRegister({ token: "valid-jwt", user: CUSTOMER_USER });
    expect(screen.getByTestId("products-probe-path")).toHaveTextContent("/products");
  });
});

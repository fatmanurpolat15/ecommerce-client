import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { I18nextProvider } from "react-i18next";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi } from "../api/authApi";
import { TOKEN_STORAGE_KEY } from "../api/axiosInstance";
import i18n from "../i18n";
import type { AuthResponse, User } from "../types/api";
import { AuthProvider } from "./AuthProvider";
import { useAuth } from "./useAuth";

vi.mock("../api/authApi", () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    getMe: vi.fn(),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockedAuthApi = vi.mocked(authApi);
const mockedToast = vi.mocked(toast);

const CUSTOMER_USER: User = {
  id: 10,
  email: "customer@example.com",
  name: "Customer One",
  role: "CUSTOMER",
};

const ADMIN_USER: User = {
  id: 99,
  email: "admin@example.com",
  name: "Admin One",
  role: "ADMIN",
};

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
      timestamp: "2026-12-07T00:00:00Z",
    },
  });
}

function AuthConsumerProbe() {
  const { token, user, loading, sessionError, isAdmin, login, logout, retrySession } = useAuth();
  return (
    <div>
      <span data-testid="token">{token ?? "null"}</span>
      <span data-testid="user">{user ? `${user.email}:${user.role}` : "null"}</span>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="isAdmin">{String(isAdmin)}</span>
      <span data-testid="sessionError">{sessionError ? sessionError.code : "null"}</span>
      <button type="button" onClick={retrySession}>
        retry
      </button>
      <button
        type="button"
        onClick={() => {
          void logout();
        }}
      >
        logout
      </button>
      <button
        type="button"
        onClick={() => {
          void login("customer@example.com", "Secret1!");
        }}
      >
        login
      </button>
    </div>
  );
}

function renderAuthProvider() {
  return render(
    <I18nextProvider i18n={i18n}>
      <AuthProvider>
        <AuthConsumerProbe />
      </AuthProvider>
    </I18nextProvider>,
  );
}

describe("AuthProvider", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    await i18n.changeLanguage("tr");
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("stays idle when no token is stored in localStorage", () => {
    renderAuthProvider();

    expect(screen.getByTestId("token")).toHaveTextContent("null");
    expect(screen.getByTestId("user")).toHaveTextContent("null");
    expect(screen.getByTestId("loading")).toHaveTextContent("false");
    expect(screen.getByTestId("sessionError")).toHaveTextContent("null");
    expect(mockedAuthApi.getMe).not.toHaveBeenCalled();
  });

  it("restores session via authApi.getMe with AbortSignal and aborts in-flight call on unmount", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "stored-jwt");
    let capturedSignal: AbortSignal | undefined;
    mockedAuthApi.getMe.mockImplementationOnce((signal) => {
      capturedSignal = signal;
      return Promise.resolve(ADMIN_USER);
    });

    const { unmount } = renderAuthProvider();

    expect(screen.getByTestId("loading")).toHaveTextContent("true");
    expect(capturedSignal).toBeInstanceOf(AbortSignal);
    expect(capturedSignal?.aborted).toBe(false);

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("false");
    });

    expect(screen.getByTestId("user")).toHaveTextContent("admin@example.com:ADMIN");
    expect(screen.getByTestId("isAdmin")).toHaveTextContent("true");
    expect(screen.getByTestId("sessionError")).toHaveTextContent("null");
    unmount();

    // Verify unmount aborts pending getMe request
    localStorage.setItem(TOKEN_STORAGE_KEY, "pending-jwt");
    let pendingSignal: AbortSignal | undefined;
    mockedAuthApi.getMe.mockImplementationOnce((signal) => {
      pendingSignal = signal;
      return new Promise<User>(() => {});
    });

    const second = renderAuthProvider();
    expect(pendingSignal?.aborted).toBe(false);
    second.unmount();
    expect(pendingSignal?.aborted).toBe(true);
  });

  it.each([401, 403, 404])(
    "clears local session on confirmed %i auth failure without calling /auth/logout",
    async (status) => {
      localStorage.setItem(TOKEN_STORAGE_KEY, "stale-jwt");
      mockedAuthApi.getMe.mockRejectedValueOnce(createAxiosError(status, "Auth rejected"));

      renderAuthProvider();

      await waitFor(() => {
        expect(screen.getByTestId("loading")).toHaveTextContent("false");
      });

      expect(screen.getByTestId("token")).toHaveTextContent("null");
      expect(screen.getByTestId("user")).toHaveTextContent("null");
      expect(screen.getByTestId("sessionError")).toHaveTextContent("null");
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
      expect(mockedAuthApi.logout).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["NETWORK_ERROR", undefined],
    ["SERVER_ERROR", 503],
  ] as const)(
    "preserves token, sets sessionError=%s on transient failure, and recovers via retrySession()",
    async (expectedCode, status) => {
      const user = userEvent.setup();
      localStorage.setItem(TOKEN_STORAGE_KEY, "valid-jwt");
      mockedAuthApi.getMe
        .mockRejectedValueOnce(createAxiosError(status, "Temporary outage"))
        .mockResolvedValueOnce(CUSTOMER_USER);

      renderAuthProvider();

      await waitFor(() => {
        expect(screen.getByTestId("sessionError")).toHaveTextContent(expectedCode);
      });

      expect(screen.getByTestId("loading")).toHaveTextContent("false");
      expect(screen.getByTestId("token")).toHaveTextContent("valid-jwt");
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe("valid-jwt");
      expect(screen.getByTestId("user")).toHaveTextContent("null");

      await user.click(screen.getByRole("button", { name: "retry" }));

      await waitFor(() => {
        expect(screen.getByTestId("user")).toHaveTextContent("customer@example.com:CUSTOMER");
      });
      expect(screen.getByTestId("sessionError")).toHaveTextContent("null");
      expect(screen.getByTestId("loading")).toHaveTextContent("false");
      expect(mockedAuthApi.getMe).toHaveBeenCalledTimes(2);
    },
  );

  it("handles auth:token-refreshed and auth:session-expired events without calling /auth/logout", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "initial-jwt");
    mockedAuthApi.getMe.mockResolvedValueOnce(CUSTOMER_USER);

    renderAuthProvider();

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("customer@example.com:CUSTOMER");
    });

    act(() => {
      window.dispatchEvent(new CustomEvent("auth:token-refreshed", { detail: "rotated-jwt" }));
    });
    expect(screen.getByTestId("token")).toHaveTextContent("rotated-jwt");

    act(() => {
      window.dispatchEvent(new Event("auth:session-expired"));
    });

    expect(screen.getByTestId("token")).toHaveTextContent("null");
    expect(screen.getByTestId("user")).toHaveTextContent("null");
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(mockedAuthApi.logout).not.toHaveBeenCalled();
    expect(mockedToast.error).toHaveBeenCalledWith(
      "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.",
    );
  });

  it("populates user on login() without triggering a redundant getMe call", async () => {
    const user = userEvent.setup();
    const authResponse: AuthResponse = {
      id: 10,
      token: "fresh-login-jwt",
      email: "customer@example.com",
      name: "Customer One",
      role: "CUSTOMER",
    };
    mockedAuthApi.login.mockResolvedValueOnce(authResponse);

    renderAuthProvider();

    await user.click(screen.getByRole("button", { name: "login" }));

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("customer@example.com:CUSTOMER");
    });

    expect(screen.getByTestId("token")).toHaveTextContent("fresh-login-jwt");
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe("fresh-login-jwt");
    expect(mockedAuthApi.getMe).not.toHaveBeenCalled();
  });

  it("calls authApi.logout once for concurrent explicit logout() calls and clears session in finally even if logout rejects", async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, "active-jwt");
    mockedAuthApi.getMe.mockResolvedValueOnce(CUSTOMER_USER);

    let rejectLogout!: (reason?: unknown) => void;
    mockedAuthApi.logout.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectLogout = reject;
        }),
    );

    renderAuthProvider();

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("customer@example.com:CUSTOMER");
    });

    const logoutBtn = screen.getByRole("button", { name: "logout" });
    await user.click(logoutBtn);
    await user.click(logoutBtn);

    expect(mockedAuthApi.logout).toHaveBeenCalledTimes(1);

    rejectLogout(createAxiosError(500, "Logout failed on server"));

    await waitFor(() => {
      expect(screen.getByTestId("token")).toHaveTextContent("null");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("null");
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});

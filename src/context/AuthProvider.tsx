import { useCallback, useEffect, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { authApi } from "../api/authApi";
import { TOKEN_STORAGE_KEY, toApiError } from "../api/axiosInstance";
import type { ApiError } from "../api/axiosInstance";
import { AuthContext } from "./authContextValue";
import type { User } from "../types/api";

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

function isConfirmedAuthFailure(apiError: ApiError): boolean {
  return (
    apiError.code === "UNAUTHORIZED" ||
    apiError.code === "FORBIDDEN" ||
    apiError.code === "NOT_FOUND" ||
    apiError.status === 401 ||
    apiError.status === 403 ||
    apiError.status === 404
  );
}

export function AuthProvider({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));
  const [sessionError, setSessionError] = useState<ApiError | null>(null);
  const [verifyAttempt, setVerifyAttempt] = useState(0);
  const logoutPromiseRef = useRef<Promise<void> | null>(null);

  const clearLocalSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setSessionError(null);
    setLoading(false);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    if (logoutPromiseRef.current) {
      return logoutPromiseRef.current;
    }

    const promise = (async () => {
      try {
        await authApi.logout().catch(() => undefined);
      } finally {
        clearLocalSession();
        logoutPromiseRef.current = null;
      }
    })();

    logoutPromiseRef.current = promise;
    return promise;
  }, [clearLocalSession]);

  const retrySession = useCallback(() => {
    if (!token && !localStorage.getItem(TOKEN_STORAGE_KEY)) {
      return;
    }
    setSessionError(null);
    setLoading(true);
    setVerifyAttempt((attempt) => attempt + 1);
  }, [token]);

  useEffect(() => {
    function handleTokenRefreshed(event: Event) {
      const newToken = (event as CustomEvent<string>).detail;
      setToken(newToken);
    }

    function handleSessionExpired() {
      clearLocalSession();
      toast.error(t("sessionExpired"));
    }

    window.addEventListener("auth:token-refreshed", handleTokenRefreshed);
    window.addEventListener("auth:session-expired", handleSessionExpired);

    return () => {
      window.removeEventListener("auth:token-refreshed", handleTokenRefreshed);
      window.removeEventListener("auth:session-expired", handleSessionExpired);
    };
  }, [t, clearLocalSession]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await authApi.login({ email, password });
    const { id, token: newToken, email: userEmail, name, role } = data;

    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setUser({ id, email: userEmail, name, role });
    setToken(newToken);
    setSessionError(null);
    setLoading(false);
  }, []);

  const register = useCallback(async (email: string, password: string, name: string) => {
    await authApi.register({ email, password, name });
  }, []);

  const hasToken = Boolean(token);

  useEffect(() => {
    if (!hasToken || user) {
      return;
    }

    const controller = new AbortController();

    authApi
      .getMe(controller.signal)
      .then((profile) => {
        if (controller.signal.aborted) {
          return;
        }
        setUser(profile);
        setSessionError(null);
        setLoading(false);
      })
      .catch((caught: unknown) => {
        if (isAbortError(caught, controller.signal)) {
          return;
        }

        const apiError = toApiError(caught);
        if (isConfirmedAuthFailure(apiError)) {
          clearLocalSession();
          return;
        }

        setSessionError(apiError);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [hasToken, user, verifyAttempt, clearLocalSession]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        sessionError,
        login,
        register,
        logout,
        retrySession,
        isAdmin: user?.role === "ADMIN",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

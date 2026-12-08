import axios, { AxiosError, AxiosHeaders } from "axios";
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api, {
  TOKEN_STORAGE_KEY,
  getApiErrorMessage,
  isApiError,
  toApiError,
} from "./axiosInstance";

function makeAxiosError(
  config: InternalAxiosRequestConfig,
  status?: number,
  message = "Error",
  timestamp = "2026-12-07T00:00:00Z",
): AxiosError {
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
      timestamp,
    },
  });
}

function makeOkResponse<T>(
  config: InternalAxiosRequestConfig,
  data: T,
): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  };
}

describe("axiosInstance", () => {
  const originalAdapter = api.defaults.adapter;

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe("toApiError, isApiError, and getApiErrorMessage", () => {
    it("maps all 5xx statuses (500, 502, 503, 504) to SERVER_ERROR", () => {
      const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;

      for (const status of [500, 502, 503, 504]) {
        const result = toApiError(makeAxiosError(config, status, `Server ${status}`));
        expect(result).toEqual({
          code: "SERVER_ERROR",
          status,
          message: `Server ${status}`,
          timestamp: "2026-12-07T00:00:00Z",
        });
        expect(isApiError(result)).toBe(true);
      }
    });

    it("maps 4xx statuses, network errors, cancel errors, and non-Axios errors", () => {
      const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;

      expect(toApiError(makeAxiosError(config, 400, "Bad")).code).toBe("BAD_REQUEST");
      expect(toApiError(makeAxiosError(config, 401, "Unauth")).code).toBe("UNAUTHORIZED");
      expect(toApiError(makeAxiosError(config, 403, "Forbidden")).code).toBe("FORBIDDEN");
      expect(toApiError(makeAxiosError(config, 404, "Missing")).code).toBe("NOT_FOUND");
      expect(toApiError(makeAxiosError(config, 409, "Duplicate")).code).toBe("CONFLICT");
      expect(toApiError(makeAxiosError(config, 422, "Unprocessable")).code).toBe("UNKNOWN_ERROR");

      const networkErr = toApiError(makeAxiosError(config));
      expect(networkErr.code).toBe("NETWORK_ERROR");

      const cancelErr = toApiError(new axios.CanceledError("canceled"));
      expect(cancelErr).toEqual({ code: "UNKNOWN_ERROR", message: "" });

      const unknownErr = toApiError(new Error("boom"), "Fallback text");
      expect(unknownErr).toEqual({ code: "UNKNOWN_ERROR", message: "Fallback text" });
      expect(getApiErrorMessage(new Error("boom"), "Fallback text")).toBe("Fallback text");

      const existing = { code: "CONFLICT" as const, status: 409, message: "Already exists" };
      expect(toApiError(existing)).toBe(existing);
      expect(isApiError({ code: "INVALID_CODE", message: "x" })).toBe(false);
    });
  });

  describe("request interceptor Bearer attachment", () => {
    it("attaches Authorization Bearer header when token is stored and omits it otherwise", async () => {
      const seenHeaders: Array<string | undefined> = [];
      const adapter: AxiosAdapter = async (config) => {
        seenHeaders.push(config.headers.Authorization as string | undefined);
        return makeOkResponse(config, { ok: true });
      };
      api.defaults.adapter = adapter;

      await api.get("/products");
      localStorage.setItem(TOKEN_STORAGE_KEY, "my-jwt-token");
      await api.get("/auth/me");

      expect(seenHeaders).toEqual([undefined, "Bearer my-jwt-token"]);
    });
  });

  describe("401 auto-refresh queue, events, and bypass exclusions", () => {
    it("coalesces concurrent 401s into one POST /auth/refresh, dispatches auth:token-refreshed, and replays both requests", async () => {
      localStorage.setItem(TOKEN_STORAGE_KEY, "expired-token");

      const refreshedTokens: string[] = [];
      const onRefreshed = (event: Event) => {
        refreshedTokens.push((event as CustomEvent<string>).detail);
      };
      window.addEventListener("auth:token-refreshed", onRefreshed);

      let resolveRefresh!: (value: { data: { token: string } }) => void;
      const postSpy = vi.spyOn(axios, "post").mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
          }) as ReturnType<typeof axios.post>,
      );

      const seenAuthByUrl: Record<string, Array<string | undefined>> = {};
      api.defaults.adapter = async (config) => {
        const url = config.url ?? "";
        seenAuthByUrl[url] = seenAuthByUrl[url] ?? [];
        const authHeader = config.headers.Authorization as string | undefined;
        seenAuthByUrl[url].push(authHeader);

        if (authHeader === "Bearer expired-token") {
          throw makeAxiosError(config, 401, "Token expired");
        }
        return makeOkResponse(config, { url, ok: true });
      };

      const req1 = api.get("/orders");
      const req2 = api.get("/cart");

      await vi.waitFor(() => {
        expect(postSpy).toHaveBeenCalledTimes(1);
      });
      expect(postSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/auth\/refresh$/),
        {},
        { withCredentials: true },
      );

      resolveRefresh({ data: { token: "fresh-token" } });

      const [res1, res2] = await Promise.all([req1, req2]);

      expect(res1.data).toEqual({ url: "/orders", ok: true });
      expect(res2.data).toEqual({ url: "/cart", ok: true });
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe("fresh-token");
      expect(refreshedTokens).toEqual(["fresh-token"]);
      expect(seenAuthByUrl["/orders"]).toEqual(["Bearer expired-token", "Bearer fresh-token"]);
      expect(seenAuthByUrl["/cart"]).toEqual(["Bearer expired-token", "Bearer fresh-token"]);

      window.removeEventListener("auth:token-refreshed", onRefreshed);
    });

    it("enforces _retry single-replay limit when replayed request also returns 401", async () => {
      localStorage.setItem(TOKEN_STORAGE_KEY, "expired-token");

      const postSpy = vi
        .spyOn(axios, "post")
        .mockResolvedValue({ data: { token: "still-invalid-token" } });

      let attempts = 0;
      api.defaults.adapter = async (config) => {
        attempts += 1;
        throw makeAxiosError(config, 401, "Unauthorized");
      };

      await expect(api.get("/auth/me")).rejects.toMatchObject({
        response: { status: 401 },
      });

      expect(postSpy).toHaveBeenCalledTimes(1);
      expect(attempts).toBe(2);
    });

    it("clears token, dispatches auth:session-expired, and rejects queued requests when refresh fails", async () => {
      localStorage.setItem(TOKEN_STORAGE_KEY, "expired-token");

      const sessionExpiredSpy = vi.fn();
      window.addEventListener("auth:session-expired", sessionExpiredSpy);

      let rejectRefresh!: (reason?: unknown) => void;
      const postSpy = vi.spyOn(axios, "post").mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectRefresh = reject;
          }) as ReturnType<typeof axios.post>,
      );

      api.defaults.adapter = async (config) => {
        throw makeAxiosError(config, 401, "Token expired");
      };

      const req1 = api.get("/orders");
      const req2 = api.get("/addresses");

      await vi.waitFor(() => {
        expect(postSpy).toHaveBeenCalledTimes(1);
      });

      const refreshErr = new Error("Refresh cookie expired");
      rejectRefresh(refreshErr);

      await expect(req1).rejects.toBe(refreshErr);
      await expect(req2).rejects.toBe(refreshErr);
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
      expect(sessionExpiredSpy).toHaveBeenCalledTimes(1);

      window.removeEventListener("auth:session-expired", sessionExpiredSpy);
    });

    it.each(["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"])(
      "bypasses 401 auto-refresh recursion for %s",
      async (endpoint) => {
        localStorage.setItem(TOKEN_STORAGE_KEY, "existing-token");
        const postSpy = vi.spyOn(axios, "post");
        const sessionExpiredSpy = vi.fn();
        window.addEventListener("auth:session-expired", sessionExpiredSpy);

        api.defaults.adapter = async (config) => {
          throw makeAxiosError(config, 401, "Unauthorized");
        };

        await expect(api.post(endpoint, {})).rejects.toMatchObject({
          response: { status: 401 },
        });

        expect(postSpy).not.toHaveBeenCalled();
        expect(sessionExpiredSpy).not.toHaveBeenCalled();
        expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe("existing-token");

        window.removeEventListener("auth:session-expired", sessionExpiredSpy);
      },
    );
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthResponse, RefreshResponse, User } from "../types/api";
import api from "./axiosInstance";
import { authApi, getMe, login, logout, refresh, register } from "./authApi";

vi.mock("./axiosInstance", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./axiosInstance")>();
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
    },
  };
});

describe("authApi", () => {
  const mockedGet = vi.mocked(api.get);
  const mockedPost = vi.mocked(api.post);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("posts registration payload to /auth/register", async () => {
    mockedPost.mockResolvedValueOnce({ data: undefined });

    await register({
      email: "user@example.com",
      password: "Password1!",
      name: "Ada Lovelace",
    });

    expect(mockedPost).toHaveBeenCalledWith("/auth/register", {
      email: "user@example.com",
      password: "Password1!",
      name: "Ada Lovelace",
    });
  });

  it("posts login credentials to /auth/login and returns AuthResponse", async () => {
    const authResponse: AuthResponse = {
      id: 1,
      token: "jwt-token",
      email: "user@example.com",
      name: "Ada Lovelace",
      role: "CUSTOMER",
    };
    mockedPost.mockResolvedValueOnce({ data: authResponse });

    const result = await login({
      email: "user@example.com",
      password: "Password1!",
    });

    expect(mockedPost).toHaveBeenCalledWith("/auth/login", {
      email: "user@example.com",
      password: "Password1!",
    });
    expect(result).toEqual(authResponse);
  });

  it("posts empty body to /auth/refresh and returns RefreshResponse", async () => {
    const refreshResponse: RefreshResponse = { token: "refreshed-jwt" };
    mockedPost.mockResolvedValueOnce({ data: refreshResponse });

    const result = await refresh();

    expect(mockedPost).toHaveBeenCalledWith("/auth/refresh", {});
    expect(result).toEqual(refreshResponse);
  });

  it("posts to /auth/logout", async () => {
    mockedPost.mockResolvedValueOnce({ data: undefined });

    await logout();

    expect(mockedPost).toHaveBeenCalledWith("/auth/logout");
  });

  it("fetches /auth/me forwarding AbortSignal and returns User", async () => {
    const user: User = {
      id: 7,
      email: "admin@example.com",
      name: "Admin User",
      role: "ADMIN",
    };
    const controller = new AbortController();
    mockedGet.mockResolvedValueOnce({ data: user });

    const result = await getMe(controller.signal);

    expect(mockedGet).toHaveBeenCalledWith("/auth/me", { signal: controller.signal });
    expect(result).toEqual(user);
    expect(authApi).toEqual({ register, login, refresh, logout, getMe });
  });
});

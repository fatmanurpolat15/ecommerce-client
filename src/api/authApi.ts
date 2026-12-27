import api from "./axiosInstance";
import type {
  AuthResponse,
  LoginRequest,
  RefreshResponse,
  RegisterRequest,
  User,
} from "../types/api";

export async function register(payload: RegisterRequest): Promise<void> {
  await api.post<void>("/auth/register", {
    email: payload.email,
    password: payload.password,
    name: payload.name,
  });
}

export async function login(payload: LoginRequest): Promise<AuthResponse> {
  const response = await api.post<AuthResponse>("/auth/login", {
    email: payload.email,
    password: payload.password,
  });
  return response.data;
}

export async function refresh(): Promise<RefreshResponse> {
  const response = await api.post<RefreshResponse>("/auth/refresh", {});
  return response.data;
}

export async function logout(): Promise<void> {
  await api.post<void>("/auth/logout");
}

export async function getMe(signal?: AbortSignal): Promise<User> {
  const response = await api.get<User>("/auth/me", { signal });
  return response.data;
}

export const authApi = {
  register,
  login,
  refresh,
  logout,
  getMe,
};

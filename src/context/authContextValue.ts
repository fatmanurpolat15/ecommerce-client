import { createContext } from "react";
import type { ApiError } from "../api/axiosInstance";
import type { User } from "../types/api";

export interface AuthContextValue {
  token: string | null;
  user: User | null;
  loading: boolean;
  sessionError: ApiError | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  retrySession: () => void;
  isAdmin: boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

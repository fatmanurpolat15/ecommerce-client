# Data Model: Foundation, Authentication & Storefront Shell (Client)

**Feature**: `001-auth-rbac` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Overview

The TechCart client maintains strongly typed DTO models under `src/types/api.ts` (1-to-1 aligned with Backend DTO records), normalized error types under `src/api/axiosInstance.ts`, centralized session context under `src/context/authContextValue.ts`, and pure form validation models under `src/utils/validators.ts`. No client database exists; persistent client state is restricted to the short-lived access JWT in `localStorage` and the browser-managed `HttpOnly` refresh cookie.

## Core TypeScript Interfaces

### 1. Domain & Auth DTOs (`src/types/api.ts`)

```ts
export type UserRole = "CUSTOMER" | "ADMIN";

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

export interface RegisterRequest {
  email: string;    // normalized: trim().toLowerCase()
  password: string; // 6–72 chars, ≥1 uppercase, ≥1 digit, ≥1 special char
  name: string;     // trimmed "firstName lastName"
}

export interface LoginRequest {
  email: string;    // normalized: trim().toLowerCase()
  password: string;
}

export interface AuthResponse {
  id: number;
  token: string;    // short-lived Bearer JWT
  email: string;
  name: string;
  role: UserRole;
}

export interface RefreshResponse {
  token: string;    // newly issued short-lived Bearer JWT
}
```

### 2. Error Normalization Models (`src/api/axiosInstance.ts`)

```ts
export interface ApiErrorResponse {
  status: number;
  message: string;
  timestamp: string; // ISO-8601 LocalDateTime string from backend
}

export type ApiErrorCode =
  | "BAD_REQUEST"    // HTTP 400
  | "UNAUTHORIZED"   // HTTP 401
  | "FORBIDDEN"      // HTTP 403
  | "NOT_FOUND"      // HTTP 404
  | "CONFLICT"       // HTTP 409
  | "SERVER_ERROR"   // HTTP 500–599
  | "NETWORK_ERROR"  // No HTTP response (offline / DNS / connection refused)
  | "UNKNOWN_ERROR"; // Fallback / cancelled / unexpected status

export interface ApiError {
  code: ApiErrorCode;
  status?: number;
  message: string;
  timestamp?: string;
}
```

### 3. Auth Context State (`src/context/authContextValue.ts`)

```ts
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
```

### 4. Form Validation & Navigation Models

**`src/utils/validators.ts`**:
```ts
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 72;

export interface RegisterFieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
}

export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export interface PasswordRuleResult {
  length: boolean;    // 6 <= length <= 72
  uppercase: boolean; // /\p{Lu}/u
  number: boolean;    // /\p{Nd}/u
  special: boolean;   // /[^\p{L}\p{N}\s]/u
}
```

**`src/components/Navbar.tsx`**:
```ts
export interface NavbarItem {
  label: string;
  path: string;
}
```

## Browser Storage, Cookies & Window Events

| Mechanism | Key / Name | Owner | Lifecycle & Security Notes |
|-----------|------------|-------|----------------------------|
| `localStorage` | `TOKEN_STORAGE_KEY` (`"token"`) | `axiosInstance.ts` & `AuthProvider.tsx` | Stores short-lived Bearer JWT (`15m` default). Read by request interceptor; updated on `login` and `auth:token-refreshed`; removed on `logout`, `auth:session-expired`, or confirmed `401`/`404` on `/auth/me`. Preserved on transient `NETWORK_ERROR` / `SERVER_ERROR`. |
| Browser Cookie | `refreshToken` | Backend (`CookieService`) | `HttpOnly; SameSite=Strict; Path=/api/v1/auth` (+ `Secure` in prod). Completely inaccessible to JavaScript; sent automatically via `withCredentials: true` on `/auth/refresh` and `/auth/logout`. |
| `window` CustomEvent | `"auth:token-refreshed"` | Dispatched by `axiosInstance.ts`, consumed by `AuthProvider.tsx` | `detail: string` (new access JWT). Keeps React `token` state synchronized after silent refresh. |
| `window` Event | `"auth:session-expired"` | Dispatched by `axiosInstance.ts`, consumed by `AuthProvider.tsx` | Triggered only when `/auth/refresh` fails. Causes `AuthProvider` to run `clearLocalSession()` (without redundant `/auth/logout`) and display localized `sessionExpired` toast. |
| `localStorage` (i18next) | `i18nextLng` | `i18next-browser-languagedetector` | Persists selected UI language (`tr` or `en`; unsupported values fall back to `tr`). |

## Client Session State Machine

```mermaid
stateDiagram-v2
    [*] --> GUEST : No token in localStorage
    [*] --> VERIFYING : Token found in localStorage (loading=true)

    GUEST --> AUTHENTICATED : login() succeeds (sets token & user directly)

    VERIFYING --> AUTHENTICATED : GET /auth/me succeeds\n(including after silent 401 -> /auth/refresh)
    VERIFYING --> GUEST : Confirmed auth failure\n(refresh failed / 401 / 404 deactivated user)\n[clearLocalSession()]
    VERIFYING --> TRANSIENT_ERROR : NETWORK_ERROR or SERVER_ERROR (5xx)\n[preserve token, set sessionError, loading=false]

    TRANSIENT_ERROR --> VERIFYING : retrySession() clicked by user
    TRANSIENT_ERROR --> GUEST : logout() clicked by user

    AUTHENTICATED --> AUTHENTICATED : Mid-session 401 -> coalesced /auth/refresh succeeds\n("auth:token-refreshed")
    AUTHENTICATED --> GUEST : Mid-session refresh fails ("auth:session-expired")\n[clearLocalSession() + toast]
    AUTHENTICATED --> GUEST : Explicit logout()\n[clearLocalSession() + best-effort POST /auth/logout]
```

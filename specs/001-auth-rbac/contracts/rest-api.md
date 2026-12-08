# REST API Contract: Foundation, Authentication & RBAC (Client)

**Feature**: `001-auth-rbac` | **Version**: `v1` (`/api/v1`) | **Date**: 2026-12-07  
**Spec**: [spec.md](../spec.md) | **Plan**: [plan.md](../plan.md) | **Data Model**: [data-model.md](../data-model.md)  
**Cross-Repo Alignment**: 100% aligned with Backend contract `ecommerce/specs/001-auth-rbac/contracts/rest-api.md`.

---

## 1. Client Transport & Credential Rules

- **Base URL**: `import.meta.env.VITE_API_URL ?? "/api/v1"` (`src/api/axiosInstance.ts`; Vite dev proxy maps `/api` -> `http://localhost:8080`).
- **Credentials**: `withCredentials: true` enabled globally on the singleton Axios client so the browser transmits the `HttpOnly; SameSite=Strict; Path=/api/v1/auth` `refreshToken` cookie on `/auth/refresh` and `/auth/logout`.
- **Bearer Header**: Request interceptor attaches `Authorization: Bearer <token>` from `localStorage.getItem("token")` when present.
- **Coalesced `401` Refresh Queue**:
  - Triggered on any `401 Unauthorized` response *except* `/auth/login`, `/auth/refresh`, `/auth/logout`, or already-retried requests (`_retry === true`).
  - Only one `POST /api/v1/auth/refresh` executes at a time; concurrent `401` requests wait in `failedQueue` and replay once with the refreshed token upon success.
  - On refresh failure: removes `token` from `localStorage`, rejects queued requests, and dispatches `window` event `"auth:session-expired"`.
- **Request Cancellation**: `GET /api/v1/auth/me` accepts an `AbortSignal` from `AuthProvider` effect cleanup; mutating auth calls (`POST /register`, `/login`, `/refresh`, `/logout`) are NEVER aborted via `AbortController` and rely on double-submit locking instead.

---

## 2. Standardized Error Envelope & Client Error Mapping

All Backend `4xx`/`5xx` responses conform to `ApiErrorResponse`:

```json
{
  "status": 401,
  "message": "Invalid email or password",
  "timestamp": "2026-12-07T18:30:00.123456"
}
```

### `toApiError` (`axiosInstance.ts`) & `apiErrorMessage` (`apiErrorMessage.ts`) Mapping

| HTTP Status / Condition | `ApiError.code` | Default i18n Key (`apiErrorMessage.ts`) | Typical Auth Override / UI Handling |
|-------------------------|-----------------|-----------------------------------------|-------------------------------------|
| `400 Bad Request` | `BAD_REQUEST` | Backend message / `errorGeneric` | Prevented upfront by client `validateRegister` / `validateLogin`; fallback toast if server rejects |
| `401 Unauthorized` | `UNAUTHORIZED` | Context override / `errorGeneric` | Login form override: `errorEmailPassword`; silent refresh triggers on protected calls; failed refresh -> `sessionExpired` toast |
| `403 Forbidden` | `FORBIDDEN` | `errorForbidden` | Access-denied toast (also used by `ProtectedRoute` cross-role redirects) |
| `404 Not Found` | `NOT_FOUND` | Backend message / `errorGeneric` | On `/auth/me`: treated as deactivated/missing account -> `clearLocalSession()`; on future admin user delete: user-not-found toast |
| `409 Conflict` | `CONFLICT` | Context override / `errorGeneric` | Register form override: `errorEmailExists` (covers both active and permanently reserved deactivated emails); future admin delete: self/last-admin conflict message |
| `500–599 Server Error` | `SERVER_ERROR` | `errorServer` | On `/auth/me`: **preserve local session** & render retryable error UI (`sessionVerifyError` / `errorServer`); on forms: localized toast |
| No response (offline/timeout) | `NETWORK_ERROR` | `errorNetwork` | On `/auth/me`: **preserve local session** & render retryable error UI; on forms: localized toast |
| Cancelled / Other | `UNKNOWN_ERROR` | `errorGeneric` | Ignored if `axios.isCancel(error)`; otherwise localized `errorGeneric` |

---

## 3. Phase 1 Endpoint Contracts

### 3.1 `POST /api/v1/auth/register` (`authApi.register`)

- **Auth**: Public
- **Request Body** (`RegisterRequest`):
  ```json
  {
    "email": "shopper@example.com",
    "password": "Password1!",
    "name": "Jane Doe"
  }
  ```
- **Client Pre-Submit Rules**:
  - `firstName`, `lastName`: non-blank; combined via `fullName(firstName, lastName)`.
  - `email`: normalized via `normalizeEmail(email)` (`trim().toLowerCase()`); must match email pattern.
  - `password`: `6–72` chars, ≥ 1 uppercase (`\p{Lu}`), ≥ 1 digit (`\p{Nd}`), ≥ 1 special character (`[^\p{L}\p{N}\s]`).
- **Responses**:
  - `200 OK` (`text/plain`): `"User registered successfully"` -> redirect to `/login` with `{ state: { registered: true } }`.
  - `400 Bad Request` (`ApiErrorResponse`) -> `BAD_REQUEST`.
  - `409 Conflict` (`ApiErrorResponse`: `"Email already registered"`) -> `CONFLICT` -> localized `t("errorEmailExists")` toast.
  - `500 Internal Server Error` (`ApiErrorResponse`) -> `SERVER_ERROR` -> localized `t("errorServer")` toast.

---

### 3.2 `POST /api/v1/auth/login` (`authApi.login`)

- **Auth**: Public
- **Request Body** (`LoginRequest`):
  ```json
  {
    "email": "shopper@example.com",
    "password": "Password1!"
  }
  ```
- **Client Pre-Submit Rules**:
  - `email`: validated locally (`validateLogin`), normalized via `normalizeEmail(email)` (`trim().toLowerCase()`).
  - `password`: required non-blank (`validateLogin`).
- **Responses**:
  - `200 OK` (`AuthResponse`) + `Set-Cookie: refreshToken=<raw>; HttpOnly; SameSite=Strict; Path=/api/v1/auth; Max-Age=2592000[; Secure]`:
    ```json
    {
      "id": 1,
      "token": "eyJhbGciOiJIUzI1NiJ9...",
      "email": "shopper@example.com",
      "name": "Jane Doe",
      "role": "CUSTOMER"
    }
    ```
    -> Persist `token` in `localStorage`, populate `user` in `AuthProvider`, navigate to validated relative `state.from` or `"/products"`.
  - `400 Bad Request` (`ApiErrorResponse`) -> `BAD_REQUEST`.
  - `401 Unauthorized` (`ApiErrorResponse`: `"Invalid email or password"`) -> `UNAUTHORIZED` -> localized `t("errorEmailPassword")` toast (uniform for unknown email, wrong password, or soft-deactivated account).
  - `500 Internal Server Error` (`ApiErrorResponse`) -> `SERVER_ERROR` -> localized `t("errorServer")` toast.

---

### 3.3 `POST /api/v1/auth/refresh` (`axiosInstance.ts` interceptor)

- **Auth**: Public (`withCredentials: true` sends `refreshToken` cookie)
- **Request Body**: `{}`
- **Responses**:
  - `200 OK` (`RefreshResponse`) + rotated `Set-Cookie: refreshToken=...`:
    ```json
    {
      "token": "eyJhbGciOiJIUzI1NiJ9..."
    }
    ```
    -> Store new `token`, emit `"auth:token-refreshed"`, replay queued requests.
  - `401 Unauthorized` (`ApiErrorResponse`: `"Refresh token missing"` | `"Invalid refresh token"` | `"Refresh token expired"`) -> clear `token`, reject queue, emit `"auth:session-expired"`, show `t("sessionExpired")` toast.
  - `500 Internal Server Error` (`ApiErrorResponse`) -> `SERVER_ERROR`.

---

### 3.4 `POST /api/v1/auth/logout` (`authApi.logout`)

- **Auth**: Public (`withCredentials: true` sends `refreshToken` cookie if present)
- **Request Body**: Empty
- **Responses**:
  - `200 OK` (`text/plain`: `"Logged out successfully"`) + expired `Set-Cookie: refreshToken=; Max-Age=0; ...` (idempotent even without cookie).
  - Client executes best-effort: local session is cleared regardless of network/server error, mobile menu closes, navigates to `"/products"`.

---

### 3.5 `GET /api/v1/auth/me` (`authApi.getMe`)

- **Auth**: Authenticated (`CUSTOMER` or `ADMIN`, Bearer JWT)
- **Responses**:
  - `200 OK` (`User`):
    ```json
    {
      "id": 1,
      "email": "shopper@example.com",
      "name": "Jane Doe",
      "role": "CUSTOMER"
    }
    ```
  - `401 Unauthorized` (`ApiErrorResponse`) -> Triggers `axiosInstance` silent `/auth/refresh`; if refresh fails (or user deactivated), `clearLocalSession()`.
  - `404 Not Found` (`ApiErrorResponse`) -> Defensive `clearLocalSession()`.
  - `500–599` (`SERVER_ERROR`) or `NETWORK_ERROR` -> **Preserve local session**, set `sessionError`, display localized retryable error state with `retrySession()`.

---

### 3.6 Administrative Backend Endpoints (Phase 1 Contract Alignment — Consumed in Later Admin UI Phases)

These endpoints are defined in the shared Phase 1 contract so Backend and Client stay 100% synchronized:

- **`GET /api/v1/auth/admin/dashboard`**: `ADMIN`-only (`200 OK` text; `401` unauthenticated; `403` `CUSTOMER`).
- **`DELETE /api/v1/auth/users/{id}`**: `ADMIN`-only soft-deactivation (`200 OK` `"User deleted successfully"`; `400` bad ID; `401` unauthenticated; `403` `CUSTOMER`; `404` `"User not found"`; `409` self-deactivation or last active `ADMIN` conflict; `500` unexpected error).
  - *Current-Code Delta*: Backend `AuthController` currently binds `DELETE /api/v1/auth/{id}` and is tracked in Backend `tasks.md` to expose `DELETE /api/v1/auth/users/{id}`. Client `/users` route remains a Phase 1 `ADMIN`-only placeholder until User Management UI is built.

---

## 4. Client Route ↔ Backend RBAC Alignment Matrix

| Client Route (`src/App.tsx`) | `ProtectedRoute` Rule | Guest Behavior | `CUSTOMER` Behavior | `ADMIN` Behavior | Aligned Backend Domain |
|------------------------------|-----------------------|----------------|---------------------|------------------|------------------------|
| `/products`, `/products/:id` | Public | Renders | Renders | Renders | `GET /api/v1/products/**`, `/categories/**`, `/stocks/**` (Public) |
| `/login`, `/register` | Public (AuthLayout) | Renders | Redirects to `/products` (or safe `state.from`) | Redirects to `/products` (or safe `state.from`) | `POST /api/v1/auth/{login,register}` (Public) |
| `/profile` | `<ProtectedRoute>` | Redirects to `/login` (`state.from`) | Renders (Customer shortcuts) | Renders (Admin shortcuts incl. `/categories`) | `GET /api/v1/auth/me` (Any Authenticated) |
| `/cart` | `allowedRoles={["CUSTOMER"]}` | Redirects to `/login` | Renders | Toast `errorForbidden` + redirect `/products` | `/api/v1/cart/**` (`CUSTOMER` only) |
| `/orders` | `allowedRoles={["CUSTOMER"]}` | Redirects to `/login` | Renders | Toast `errorForbidden` + redirect `/products` | Customer `/api/v1/orders/**` (`CUSTOMER` only) |
| `/addresses` | `allowedRoles={["CUSTOMER"]}` | Redirects to `/login` | Renders | Toast `errorForbidden` + redirect `/products` | `/api/v1/addresses/**` (`CUSTOMER` only) |
| `/categories` | `allowedRoles={["ADMIN"]}` | Redirects to `/login` | Toast `errorForbidden` + redirect `/products` | Renders | `POST/PUT/DELETE /api/v1/categories/**` (`ADMIN` only) |
| `/admin/orders` | `allowedRoles={["ADMIN"]}` | Redirects to `/login` | Toast `errorForbidden` + redirect `/products` | Renders | `PATCH /api/v1/orders/{id}/status` (`ADMIN` only) |
| `/admin/payments` | `allowedRoles={["ADMIN"]}` | Redirects to `/login` | Toast `errorForbidden` + redirect `/products` | Renders | `/api/v1/admin/**`, `GET /api/v1/transactions/**` (`ADMIN` only) |
| `/stocks` | `allowedRoles={["ADMIN"]}` | Redirects to `/login` | Toast `errorForbidden` + redirect `/products` | Renders | `PUT /api/v1/stocks/{productId}` (`ADMIN` only) |
| `/users` | `allowedRoles={["ADMIN"]}` | Redirects to `/login` | Toast `errorForbidden` + redirect `/products` | Renders | `DELETE /api/v1/auth/users/{id}`, `/auth/admin/dashboard` (`ADMIN` only) |
| `*` (unknown path) | Catch-all | Redirects to `/products` | Redirects to `/products` | Redirects to `/products` | N/A |

---

## 5. Current-Code Deltas Tracked for `tasks.md`

| # | File | Current Code Behavior | Target Behavior |
|---|------|-----------------------|-----------------|
| C1 | `src/api/authApi.ts`, `src/context/AuthProvider.tsx` | `AuthProvider` invokes `api.post`/`api.get` directly | All auth calls encapsulated in typed `src/api/authApi.ts` |
| C2 | `src/api/axiosInstance.ts` | `toApiError` maps only `500` to `SERVER_ERROR` | Map all `5xx` (`500–599`) to `SERVER_ERROR` |
| C3 | `src/utils/validators.ts`, `Login.tsx`, `Register.tsx` | Missing `MAX=72`, missing `normalizeEmail` lowercasing, missing `validateLogin` on `Login.tsx`, missing re-entrant `if (loading) return;` | Full parity `6–72` + complexity, `normalizeEmail` on both forms, localized inline `Login` validation, re-entrant guards |
| C4 | `src/App.tsx`, `src/components/ProtectedRoute.tsx` | `/cart`, `/orders`, `/addresses` omit `allowedRoles={["CUSTOMER"]}`; `ProtectedRoute` renders children when `user === null` | `allowedRoles={["CUSTOMER"]}` on shopping routes; fail-closed `ProtectedRoute` with transient error retry state |
| C5 | `src/context/AuthProvider.tsx` | Signs out on any `/auth/me` error; `handleSessionExpired` calls `logout()` (redundant `/auth/logout`) | Preserve local session on `NETWORK_ERROR`/`SERVER_ERROR` with `sessionError` + `retrySession()`; `clearLocalSession()` on `auth:session-expired` |
| C6 | `src/pages/Profile.tsx` | No loading/error states; omits `/categories` for `ADMIN` | Explicit loading & retryable error states + `/categories` shortcut for `ADMIN` |
| C7 | `src/components/Navbar.tsx`, `AuthLayout.tsx`, `i18n.ts` | Missing `aria-label` on avatar & mobile menu toggle, no `Escape` close, no catalog link in `AuthLayout`, role flash before `user` loads | Full a11y labels, `Escape` handler, focus rings, `<Link to="/products">` in `AuthLayout`, `user?.role === "CUSTOMER"` menu guard, 100% `tr`/`en` key parity |

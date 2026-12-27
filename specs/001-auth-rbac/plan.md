# Implementation Plan: Foundation, Authentication, Role-Gated Navigation & Storefront Shell (Client)

**Branch**: `001-auth-rbac` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-auth-rbac/spec.md`

## Summary

Harden and complete Phase 1 (`001-auth-rbac`) authentication flows, centralized `authApi` transport, full password/email validation parity, coalesced silent token refresh, resilient session verification (distinguishing confirmed auth failures from transient network/`5xx` errors), fail-closed role-gated route protection (`CUSTOMER` vs `ADMIN`), complete profile states, and accessible bilingual storefront shell (`tr`/`en`) in the TechCart React SPA. All decisions from Session `2026-12-07` are encoded alongside remediations required to satisfy Client Constitution `v1.1.0` and achieve 100% contract parity with the Spring Boot backend.

## Technical Context

**Language/Version**: TypeScript `~6.0.2` (strict ESM, `tsconfig.app.json` with `strict`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noFallthroughCasesInSwitch`)

**Primary Dependencies**: React `19.2.8`, React DOM `19.2.8`, Vite `8.3.0` (`@vitejs/plugin-react`), React Router `7.18.4` (`react-router-dom`), Tailwind CSS `v4` (`4.3.3`, `@tailwindcss/vite`), Axios `1.20.0`, `i18next` `26.4.2` + `react-i18next` `17.0.15` + `i18next-browser-languagedetector` `8.2.1`, `sonner` `2.0.8`

**Storage**: Browser `localStorage` (`token` key for short-lived Bearer JWT); browser-managed `HttpOnly` + `SameSite=Strict` `refreshToken` cookie sent via Axios `withCredentials: true`; `i18next` language preference storage

**Testing**: Vitest `5.1.2` (`vitest.config.ts`), `jsdom` `31.0.1`, `@testing-library/react` `16.3.3`, `@testing-library/jest-dom` `8.0.0`, `@testing-library/user-event` `14.6.14` (`npm test`, plus `npm run lint` and `npm run build`)

**Target Platform**: Modern desktop and mobile web browsers (responsive `375px` mobile, `768px` tablet, `1280px+` desktop), communicating with `/api/v1` (Vite dev proxy `/api` -> `http://localhost:8080`, or `VITE_API_URL`)

**Project Type**: web-application (single-page storefront client)

**Performance Goals**: Instant client-side validation (`<16ms`), zero layout shift on protected route loading, single coalesced `/auth/refresh` request under concurrent `401` bursts, zero redundant `/auth/logout` or `/auth/me` calls

**Constraints**: Zero raw `fetch` or unconfigured `axios` calls in UI; strict `tr`/`en` localization parity with zero raw backend strings on error states; accessible keyboard/ARIA compliance; zero new runtime dependencies

**Scale/Scope**: Phase 1 authentication shell governing 14 routes (public catalog, auth pages, profile, 3 `CUSTOMER`-only routes, 5 `ADMIN`-only routes, catch-all redirect) and shared auth/error infrastructure used by all later storefront phases

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Evaluated against Client Constitution `v1.1.0` (`.specify/memory/constitution.md`):

| Principle | Current Baseline Status | Required Phase 1 Remediation / Verification | Post-Design Gate |
|-----------|-------------------------|---------------------------------------------|------------------|
| **I. Centralized API Service Layer & Backend Contract Alignment** | **Partial (Tracked Baseline Debt)** — `AuthProvider.tsx` invokes `api.post` / `api.get` directly instead of a typed `src/api/authApi.ts` module; `toApiError` maps only `500` (not `502`/`503`/`504`) to `SERVER_ERROR`. | Extract typed `src/api/authApi.ts` (`register`, `login`, `refresh`, `logout`, `getMe`) with DTOs in `src/types/api.ts`; update `toApiError` so any `5xx` maps to `SERVER_ERROR`; keep `withCredentials: true` and refresh queue centralized in `axiosInstance.ts`. | **PASS** (after remediation) |
| **II. Complete Asynchronous UI State Coverage** | **Partial (Gaps)** — `AuthProvider` signs user out immediately on transient `/auth/me` errors; `Profile.tsx` lacks explicit loading and retryable error states; `ProtectedRoute.tsx` lacks a transient-error recovery view. | Preserve local session on transient network/`5xx` `/auth/me` failures and expose `sessionError` + `retrySession()`; render localized retryable error states in `ProtectedRoute` and `Profile`, plus explicit loading state in `Profile`. | **PASS** (after remediation) |
| **III. Centralized Currency & Money Formatting** | **N/A for Auth** — No monetary values are rendered on auth, navbar, or profile screens. | Confirm no ad-hoc currency formatting introduced. | **PASS** |
| **IV. Form Validation & Double-Submit Protection** | **Partial (Gaps)** — `Register.tsx` omits `MAX_PASSWORD_LENGTH = 72` and re-entrant `if (loading) return;`; `Login.tsx` omits client-side localized validation (`validateLogin`), email lowercasing, and re-entrant submit guard. | Add `MAX_PASSWORD_LENGTH = 72`, `normalizeEmail`, and `validateLogin` in `src/utils/validators.ts`; wire inline validation + clear-on-edit + re-entrant submit lock in both `Login.tsx` and `Register.tsx`. | **PASS** (after remediation) |
| **V. Responsive Design & Foundational Accessibility (a11y)** | **Partial (Gaps)** — `Navbar.tsx` profile avatar `<Link>` and mobile menu toggle `<button>` lack localized `aria-label`; mobile menu lacks `Escape` dismissal; `AuthLayout.tsx` brand header has no link back to `/products`; focus rings missing on several nav links/buttons. | Add localized `aria-label` to avatar link and mobile menu button, add `Escape` handler for mobile menu, add `focus-visible:` rings, make `AuthLayout` brand a `<Link to="/products">`, verify `375px`/`768px`/`1280px+` without overflow. | **PASS** (after remediation) |
| **VI. Strict TypeScript, Localization & Modular Frontend Architecture** | **Partial (Gaps)** — `App.tsx` omits `allowedRoles={["CUSTOMER"]}` on `/cart`, `/orders`, `/addresses`; `ProtectedRoute.tsx` fails open when `user === null` on role-restricted routes; `Profile.tsx` omits `/categories` admin shortcut; Vitest coverage missing for auth/RBAC modules. | Enforce `allowedRoles={["CUSTOMER"]}` on `/cart`, `/orders`, `/addresses`; make `ProtectedRoute` fail closed; add `/categories` link to `Profile.tsx`; add full `tr`/`en` keys in `src/i18n.ts`; add comprehensive Vitest + RTL unit/component tests; pass `npm run lint`, `npm run build`, `npm test`. | **PASS** (after remediation) |

## Project Structure

### Documentation (this feature)

```text
specs/001-auth-rbac/
├── spec.md              # Approved feature specification (with Session 2026-12-07 clarifications)
├── plan.md              # This file (/speckit-plan output)
├── data-model.md        # Client auth/user/error interfaces, storage, and session state machine
├── contracts/
│   └── rest-api.md      # Backend-aligned REST API contract & client error mapping
└── tasks.md             # Phase 2 implementation checklist (/speckit-tasks output - not created here)
```

### Source Code (repository root)

```text
src/
├── api/
│   ├── apiErrorMessage.ts             # Localized error-code -> i18n message mapper
│   ├── authApi.ts                     # NEW: Typed auth domain service (register, login, refresh, logout, getMe)
│   ├── authApi.test.ts                # NEW: Unit tests for authApi
│   ├── axiosInstance.ts               # Singleton Axios client, Bearer attachment, 401 refresh queue, 5xx mapping
│   └── axiosInstance.test.ts          # NEW: Coalesced 401 refresh, replay, session-expired & toApiError tests
├── components/
│   ├── AuthLayout.tsx                 # Focused auth shell + clickable brand Link to /products + LanguageSwitcher
│   ├── LanguageSwitcher.tsx           # TR/EN toggle with aria-pressed & role="group"
│   ├── Navbar.tsx                     # Persona-gated desktop/mobile header, a11y labels, Escape dismissal
│   ├── Navbar.test.tsx                # NEW: Guest/CUSTOMER/ADMIN menu, logout, mobile drawer & a11y tests
│   ├── ProtectedRoute.tsx             # Fail-closed auth + role guard + loading & transient error retry view
│   ├── ProtectedRoute.test.tsx        # NEW: Guest redirect, CUSTOMER/ADMIN cross-role blocks, transient error tests
│   └── TextField.tsx                  # Accessible form field (label, aria-invalid, aria-describedby, role="alert")
├── context/
│   ├── AuthProvider.tsx               # Session lifecycle, transient error preservation, clean logout ordering
│   ├── AuthProvider.test.tsx          # NEW: Reload restore, confirmed 401 sign-out, transient 5xx/network retry tests
│   ├── authContextValue.ts            # AuthContextValue (adds sessionError, retrySession)
│   └── useAuth.ts                     # Context consumer hook
├── pages/
│   ├── Login.tsx                      # Client validation, email normalization, safe redirect, double-submit guard
│   ├── Login.test.tsx                 # NEW: Validation, redirect sanitization, invalid-credentials error tests
│   ├── Profile.tsx                    # Identity summary, loading/retry error states, complete CUSTOMER/ADMIN links
│   ├── Profile.test.tsx               # NEW: Role links (including /categories), loading & retry error tests
│   ├── Register.tsx                   # 6–72 complexity rules, live checklist, email normalization, double-submit guard
│   └── Register.test.tsx              # NEW: Complexity validation, live checklist, 409 conflict & redirect tests
├── types/
│   └── api.ts                         # User, UserRole, RegisterRequest, LoginRequest, AuthResponse, RefreshResponse
├── utils/
│   ├── validators.ts                  # MIN=6, MAX=72, normalizeEmail, checkPasswordRules, validateRegister, validateLogin
│   └── validators.test.ts             # NEW: Exhaustive parity tests for password, email, register & login rules
├── App.tsx                            # Route definitions with CUSTOMER-only /cart, /orders, /addresses & ADMIN routes
├── i18n.ts                            # Complete TR/EN dictionary for all auth, validation, error, nav & a11y keys
├── index.css                          # Tailwind CSS v4 + dark glassmorphism + prefers-reduced-motion
└── main.tsx                           # BrowserRouter -> AuthProvider -> App + Sonner Toaster
```

**Structure Decision**: Strictly follow the canonical `src/` modular layout from Client Constitution `v1.1.0`. Introduce `src/api/authApi.ts` to close the `TODO(API_SERVICES)` baseline debt for authentication, keep all validation pure inside `src/utils/validators.ts`, keep state management in `AuthProvider.tsx` without adding new state libraries, and colocate Vitest `*.test.ts(x)` suites next to each unit/component under test.

## Architecture: Auth, Refresh, ProtectedRoute, Shell & i18n

```mermaid
sequenceDiagram
    participant U as User / Router
    participant PR as ProtectedRoute
    participant AP as AuthProvider
    participant AA as authApi
    participant AX as axiosInstance (Interceptor)
    participant BE as Backend (/api/v1/auth)

    Note over U,BE: 1. Page Reload with Stored Token
    U->>PR: Navigate to /orders (allowedRoles=["CUSTOMER"])
    PR->>AP: loading=true -> renders FullScreenLoader (role="status")
    AP->>AA: getMe()
    AA->>AX: GET /auth/me (Authorization: Bearer <token>)
    AX->>BE: GET /api/v1/auth/me

    alt Access Token Expired (401)
        BE-->>AX: 401 Unauthorized ErrorResponse
        AX->>BE: POST /api/v1/auth/refresh (single coalesced call, withCredentials)
        alt Refresh Succeeds
            BE-->>AX: 200 { token } + rotated HttpOnly cookie
            AX->>AX: Save token + dispatch "auth:token-refreshed" + replay queued /auth/me
            BE-->>AX: 200 UserResponse
            AX-->>AP: User resolved -> loading=false, sessionError=null
            PR-->>U: Role verified -> renders route (or redirects ADMIN to /products)
        else Refresh Fails (401)
            BE-->>AX: 401 Unauthorized
            AX->>AX: Remove token + dispatch "auth:session-expired"
            AP->>AP: clearLocalSession() (no redundant /auth/logout) + toast(sessionExpired)
            PR-->>U: Redirect to /login (preserving state.from)
        end
    else Transient Network or 5xx Error
        BE-->>AX: Network Error / 500-504
        AX-->>AP: ApiError (NETWORK_ERROR | SERVER_ERROR)
        AP->>AP: Preserve token, set sessionError, loading=false
        PR-->>U: Render localized retryable error state (Retry / Sign Out)
    end
```

### Shell & Persona Navigation Architecture
- **Shell Split (`App.tsx`)**: `/login` and `/register` omit `<Navbar />` and wrap content in `<AuthLayout>` (floating `<LanguageSwitcher />`, clickable brand `<Link to="/products">`, centered glassmorphism card). All other routes render sticky `<Navbar />` above `<main>`.
- **Persona Navigation (`Navbar.tsx`)**:
  - **Guest (`!token`)**: `Products`, `<LanguageSwitcher />`, `Sign In` button.
  - **Pending / Unresolved (`token && !user`)**: Show only `Products` in main links (preventing premature `CUSTOMER` menu flash for an `ADMIN` while `/auth/me` is in flight), alongside avatar, language switcher, and `Sign Out`.
  - **`CUSTOMER` (`user.role === "CUSTOMER"`)**: `Products`, `Cart`, `My Orders` + avatar link to `/profile` + display name + `Sign Out`.
  - **`ADMIN` (`user.role === "ADMIN"`)**: `Products`, `Categories`, `Orders`, `Payments`, `Stock`, `Users` + avatar link to `/profile` + display name + `Sign Out`.
- **Localization (`src/i18n.ts`)**: `tr` default fallback, `en` full parity; browser detector resolves locale; every label, placeholder, validation error, toast, status, and `aria-label` is sourced from `t(...)`.

## Remediation Design

### 1. Typed `src/api/authApi.ts` & `5xx` Error Normalization
- Create `src/api/authApi.ts` encapsulating all auth network calls through the singleton `api` instance (`src/api/axiosInstance.ts`):
  - `register(payload: RegisterRequest): Promise<void>` -> `POST /auth/register`
  - `login(payload: LoginRequest): Promise<AuthResponse>` -> `POST /auth/login`
  - `logout(): Promise<void>` -> `POST /auth/logout`
  - `getMe(signal?: AbortSignal): Promise<User>` -> `GET /auth/me`
  - *(Note: `POST /auth/refresh` stays on raw `axios.post` inside `axiosInstance.ts` response interceptor to avoid interceptor recursion, typed with `RefreshResponse` from `src/types/api.ts`.)*
- Update `toApiError` in `src/api/axiosInstance.ts` so any HTTP status `>= 500 && < 600` maps to `code: "SERVER_ERROR"` (not only `500`), ensuring `502`/`503`/`504` gateway errors are reliably treated as transient server failures.
- Guard `axiosInstance.ts` response interceptor so `/auth/logout` never triggers refresh recursion if it ever returns `401`.

### 2. Password Complexity, Email Normalization & Sign-In Validation (Decision Q1)
- **`src/utils/validators.ts`**:
  - Export `MIN_PASSWORD_LENGTH = 6` and `MAX_PASSWORD_LENGTH = 72`.
  - Export `normalizeEmail(email: string): string` returning `email.trim().toLowerCase()`.
  - Update `checkPasswordRules(password)` so `length` verifies `password.length >= MIN_PASSWORD_LENGTH && password.length <= MAX_PASSWORD_LENGTH` (or expose `minLength` / `maxLength` and keep `length` true only inside `[6, 72]`), while `uppercase` (`/\p{Lu}/u`), `number` (`/\p{Nd}/u`), and `special` (`/[^\p{L}\p{N}\s]/u`) stay 100% aligned with Backend `RegisterRequest`.
  - Update `validateRegister`: check `password.length > MAX_PASSWORD_LENGTH` returning localized `t("registerPage.errors.passwordLong", { max: MAX_PASSWORD_LENGTH })`; validate trimmed email via `EMAIL_PATTERN`.
  - Add `LoginFieldErrors` (`{ email?: string; password?: string }`) and `validateLogin(email: string, password: string, t: TFunction): LoginFieldErrors` checking required/valid trimmed email and required password.
  - Generalize `hasErrors(errors: Record<string, string | undefined>): boolean` so both `RegisterFieldErrors` and `LoginFieldErrors` use it seamlessly.
- **`src/pages/Register.tsx`**:
  - Add re-entrant guard `if (loading) return;` at start of `handleSubmit`.
  - Submit `normalizeEmail(email)` and `fullName(firstName, lastName)`.
  - Update length rule label in `src/i18n.ts` to reflect `6–72` characters (or display max-length error clearly) in both `tr` and `en`.
- **`src/pages/Login.tsx`**:
  - Track `fieldErrors: LoginFieldErrors` and `clearFieldError(field)` on `email` / `password` input changes.
  - In `handleSubmit`: guard `if (loading) return;`, run `validateLogin(email, password, t)`, abort before network call if `hasErrors(errors)`, submit `normalizeEmail(email)`.
  - Pass `error={fieldErrors.email}` and `error={fieldErrors.password}` to `<TextField>` so `aria-invalid`, `aria-describedby`, and `role="alert"` render automatically.
  - Keep `resolveRedirect` relative-path whitelist (`from.startsWith("/") && !from.startsWith("//")`), defaulting to `"/products"`.
  - Redirect authenticated users away from `/login` and `/register` when `Boolean(token && user)` (so a transient `/auth/me` error doesn't cause an unrecoverable loop).

### 3. Fail-Closed `ProtectedRoute.tsx` & Strict `CUSTOMER` Routes in `App.tsx` (Decision Q2)
- **`src/App.tsx`**:
  - Update `/cart`, `/orders`, and `/addresses` from `<ProtectedRoute>` to `<ProtectedRoute allowedRoles={["CUSTOMER"]}>`.
  - Keep `/profile` as `<ProtectedRoute>` (accessible to both `CUSTOMER` and `ADMIN`).
  - Keep `/admin/orders`, `/admin/payments`, `/categories`, `/stocks`, and `/users` as `<ProtectedRoute allowedRoles={["ADMIN"]}>`.
- **`src/components/ProtectedRoute.tsx`**:
  - Evaluation order (strictly fail-closed):
    1. If `loading` -> render `<FullScreenLoader label={t("loading")} />`.
    2. If `!token` -> `<Navigate to="/login" replace state={{ from: location.pathname }} />`.
    3. If `sessionError && !user` -> render an accessible localized retryable error panel (`role="alert"`) displaying `apiErrorMessage(sessionError, t)` with a **Retry** button (`retrySession()`) and a **Sign Out** fallback button (`logout()`). Never render `{children}`!
    4. If `allowedRoles && (!user || !allowedRoles.includes(user.role))` -> trigger `toast.error(t("errorForbidden"))` once (in `useEffect` guarded by ref or condition) and navigate to `"/products"` with `{ replace: true }`; return `null` so restricted content never mounts.
    5. Otherwise render `<>{children}</>`.

### 4. Resilient `AuthProvider.tsx` & Clean Logout Ordering (Decision Q4)
- **`src/context/authContextValue.ts`**:
  - Extend `AuthContextValue` with:
    - `sessionError: ApiError | null`
    - `retrySession: () => void`
    - `logout: () => Promise<void>` (or `() => void` returning `Promise<void>`)
- **`src/context/AuthProvider.tsx`**:
  - Define internal `clearLocalSession()` that removes `TOKEN_STORAGE_KEY`, clears `token`, `user`, `sessionError`, and sets `loading = false` without firing a network request.
  - On `auth:session-expired` window event: call `clearLocalSession()` and `toast.error(t("sessionExpired"))` — eliminating the current redundant `POST /auth/logout` call after a failed refresh!
  - On explicit `logout()`:
    - Guard against concurrent logout invocations (`isLoggingOutRef`).
    - Capture whether a session existed, call `clearLocalSession()` immediately (so protected UI/header updates without flicker), and invoke `authApi.logout()` best-effort in a `try/catch` (cookie cleared by backend; local state already clean).
  - On `GET /auth/me` verification (triggered on initial load when `token && !user` or when `retrySession()` increments a `verifyAttempt` counter):
    - Pass an `AbortController` signal to `authApi.getMe(controller.signal)` (Constitution Principle I request cancellation for `GET`!).
    - On success: set `user(data)`, `sessionError(null)`, `loading(false)`.
    - On error (ignoring cancelled requests): normalize via `toApiError(caught)`:
      - If `apiError.code === "UNAUTHORIZED"` or `apiError.code === "NOT_FOUND"` (confirmed auth failure / failed refresh / deactivated user): call `clearLocalSession()`.
      - Otherwise (`NETWORK_ERROR`, `SERVER_ERROR`, or other transient non-auth failure): preserve `token` in `localStorage` and React state, set `sessionError(apiError)`, set `loading(false)`.
  - On `login(email, password)`: call `authApi.login({ email, password })`, store `token`, set `user`, clear `sessionError`, set `loading(false)` — since `user` is now populated, no duplicate `/auth/me` call fires right after login.

### 5. Complete `Profile.tsx` States & Shortcuts
- Handle all async states per Constitution Principle II:
  - `loading` -> accessible loading status (`role="status"`).
  - `sessionError && !user` -> localized error alert (`role="alert"`) with Retry button calling `retrySession()`.
  - `success` (`user` present) -> avatar initial, display name, email address, and complete role shortcuts:
    - `ADMIN`: `/categories` *(added to align with `Navbar.tsx`)*, `/admin/orders`, `/admin/payments`, `/stocks`, `/users`.
    - `CUSTOMER`: `/cart`, `/orders`, `/addresses`.

### 6. Accessibility & Shell Polish (`Navbar.tsx`, `AuthLayout.tsx`, `i18n.ts`)
- **`Navbar.tsx`**:
  - Add localized `aria-label={t("profile")}` to the profile avatar `<Link to="/profile">`.
  - Add localized `aria-label={mobileOpen ? t("closeMenu") : t("openMenu")}` to the mobile hamburger `<button>`.
  - Add `Escape` key listener while `mobileOpen` is `true` to close the drawer cleanly.
  - Add visible `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400` rings to links and buttons.
  - Show `CUSTOMER` nav links only when `user?.role === "CUSTOMER"` (not merely `token` truthy), avoiding role-menu flash before `/auth/me` resolves.
- **`AuthLayout.tsx`**:
  - Wrap the top brand emblem & title in `<Link to="/products" ...>` with visible focus ring so users on `/login` and `/register` have an obvious, keyboard-accessible path back to the public product catalog.
- **`src/i18n.ts`**:
  - Add matching `tr` and `en` entries for all new keys (`openMenu`, `closeMenu`, `retry`, `sessionVerifyError`, `registerPage.errors.passwordLong`, `loginPage.errors.emailRequired`, `loginPage.errors.emailInvalid`, `loginPage.errors.passwordRequired`, etc.) and verify 100% key parity.

### 7. Future Compliance Extensibility (KVKK/GDPR)
- Deactivated user emails remain permanently reserved on the backend (`409 Conflict` -> `errorEmailExists`). If KVKK/GDPR right-to-be-forgotten erasure is needed in the future, it can be extended on the backend via email anonymization or a partial unique index (`WHERE deleted = false`) without requiring changes to Client registration validation or error mapping.

### 8. Automated Testing Strategy (Vitest + React Testing Library)
- `src/utils/validators.test.ts`: `MIN=6`, `MAX=72`, uppercase/digit/special Unicode checks, `normalizeEmail`, `validateRegister`, `validateLogin`, `hasErrors`.
- `src/api/authApi.test.ts`: verifies payloads and endpoints for `register`, `login`, `logout`, `getMe` (with `AbortSignal`).
- `src/api/axiosInstance.test.ts`: verifies Bearer header injection, single coalesced `/auth/refresh` across concurrent `401`s, single retry limit (`_retry`), `auth:token-refreshed` and `auth:session-expired` dispatch, `500`/`502`/`503`/`504` -> `SERVER_ERROR`, and network error mapping.
- `src/context/AuthProvider.test.tsx`: verifies reload session restore, confirmed `401` sign-out, transient `NETWORK_ERROR`/`503` preservation + `retrySession()` recovery, `auth:session-expired` cleanup without redundant `/auth/logout`, and explicit `logout()`.
- `src/components/ProtectedRoute.test.tsx`: verifies loading spinner, guest redirect with `state.from`, `CUSTOMER` blocked from `ADMIN` routes, `ADMIN` blocked from `CUSTOMER` routes (`/cart`, `/orders`, `/addresses`), fail-closed when `user === null`, and transient error retry UI.
- `src/pages/Login.test.tsx` & `src/pages/Register.test.tsx`: verifies client-side validation & clear-on-edit, email normalization, live password checklist, double-submit locking, `401`/`409` localized toasts, safe vs unsafe (`//evil.example`, `https://evil.example`) redirect handling, and `TR`/`EN` switching.
- `src/pages/Profile.test.tsx` & `src/components/Navbar.test.tsx`: verifies persona menus (including `/categories` on `ADMIN` profile), `aria-label` attributes, `Escape` mobile drawer close, and loading/error states.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No unresolved constitutional violations remain after the remediations above. Zero new runtime dependencies are introduced.

| Pre-Existing Baseline Debt Outside Phase 1 Auth Scope | Why Deferred | Follow-Up Tracking |
|-------------------------------------------------------|--------------|--------------------|
| Direct `api.get` calls in `src/hooks/useProducts.ts` | Product catalog fetching belongs to Phase 2 (`Products` feature), outside `001-auth-rbac`. | Tracked under `TODO(API_SERVICES)` in Client Constitution `v1.1.0`. |
| Hardcoded `aria-label` strings in `ActiveFilterBadges.tsx`, `MobileFilterDrawer.tsx`, `Pagination.tsx` | Catalog filter/pagination components belong to Phase 2, outside `001-auth-rbac`. | Tracked under `TODO(A11Y_I18N_AUDIT)` in Client Constitution `v1.1.0`. |

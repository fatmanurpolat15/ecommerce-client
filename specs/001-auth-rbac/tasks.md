# Tasks: Foundation, Authentication, Role-Gated Navigation & Storefront Shell (Client)

**Input**: Design documents from `/specs/001-auth-rbac/` (`spec.md`, `plan.md`, `data-model.md`, `contracts/rest-api.md`)

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `data-model.md`, `contracts/rest-api.md`, Client Constitution `v1.1.0` (`.specify/memory/constitution.md`)

**Tests**: Explicitly required by Client Constitution `v1.1.0` (Mandatory `npm test` quality gate & Automated Testing Policy) and `plan.md` Section 8. Colocated Vitest + React Testing Library suites cover validators, `authApi`, `axiosInstance`, `AuthProvider`, `ProtectedRoute`, `Navbar`, `Login`, `Register`, and `Profile`.

**Organization**: Tasks are grouped by user story in priority order (`P1`: US1, US2, US3, US5 → `P2`: US4, US6) to enable independent implementation and testing of each story. `[x]` marks tasks already implemented and verified compliant in the current codebase; `[ ]` marks missing, partial, or non-compliant tasks required to achieve 100% alignment with `spec.md` and `plan.md`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`–`[US6]`), applied strictly to user-story phases
- Exact file paths are included in every task description

## Path Conventions

- Client repository root: `src/`, `src/api/`, `src/components/`, `src/context/`, `src/pages/`, `src/types/`, `src/utils/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verify baseline React 19, TypeScript 6, Vite 8, Tailwind CSS v4, Vitest 5, and root application provider setup already provisioned in the repository.

- [x] T001 Verify React 19, TypeScript 6 (`strict` `tsconfig.app.json`), Vite 8 (`/api` dev proxy), Tailwind CSS v4, React Router v7, Axios, `i18next`, `sonner`, and ESLint 10 configuration in `package.json`, `vite.config.ts`, `tsconfig.app.json`, and `eslint.config.js`
- [x] T002 [P] Verify Vitest 5, `jsdom`, and React Testing Library test harness in `vitest.config.ts` and `src/test/setup.ts`
- [x] T003 [P] Configure root providers (`BrowserRouter`, `AuthProvider`, `<Toaster theme="dark" position="top-center" richColors closeButton />`) and dark glassmorphism / `prefers-reduced-motion` styles in `src/main.tsx` and `src/index.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core auth DTO types, typed `authApi` module, `5xx` error normalization & refresh interceptor hardening, extended `AuthContextValue` contract, and complete `tr`/`en` localization keys required before user story remediations.

**⚠️ CRITICAL**: Complete all remaining `[ ]` tasks in this phase before implementing or verifying user story remediations.

- [x] T004 [P] Define base `UserRole` and `User` (`User.id`, `User.email`, `User.name`, `User.role` per `data-model.md`) in `src/types/api.ts` and `useAuth` consumer hook in `src/context/useAuth.ts`
- [x] T005 [P] Implement accessible `TextField` input component (`<label htmlFor>`, `aria-invalid`, `aria-describedby`, `role="alert"`, trailing/footer slots) in `src/components/TextField.tsx`
- [x] T006 [P] Implement localized `apiErrorMessage` mapper in `src/api/apiErrorMessage.ts` and baseline Axios singleton (`withCredentials: true`, Bearer header attachment, coalesced `401` `/auth/refresh` queue) in `src/api/axiosInstance.ts`
- [x] T007 [P] Add `RegisterRequest` (`RegisterRequest.email`, `RegisterRequest.password`, `RegisterRequest.name`), `LoginRequest` (`LoginRequest.email`, `LoginRequest.password`), `AuthResponse` (`AuthResponse.id`, `AuthResponse.token`, `AuthResponse.email`, `AuthResponse.name`, `AuthResponse.role`), and `RefreshResponse` (`RefreshResponse.token`) interfaces per `data-model.md` in `src/types/api.ts`
- [x] T008 [P] Create typed `src/api/authApi.ts` encapsulating `register`, `login`, `logout`, and `getMe(signal?: AbortSignal)` through the singleton Axios client (resolving `TODO(API_SERVICES)` for authentication)
- [x] T009 [P] Update `toApiError` in `src/api/axiosInstance.ts` to map all `5xx` statuses (`500–599`) to `ApiError.code = "SERVER_ERROR"` (`ApiError.status`, `ApiError.message`, `ApiError.timestamp` per `data-model.md`), type `/auth/refresh` with `RefreshResponse`, and exclude `/auth/logout` from `401` refresh recursion
- [x] T010 [P] Extend `AuthContextValue` with `sessionError: ApiError | null`, `retrySession: () => void`, and `logout: () => Promise<void>` (`AuthContextValue.token`, `AuthContextValue.user`, `AuthContextValue.loading`, `AuthContextValue.sessionError`, `AuthContextValue.retrySession`, `AuthContextValue.logout` per `data-model.md`) in `src/context/authContextValue.ts`
- [x] T011 Add all missing `tr` and `en` dictionary keys (`openMenu`, `closeMenu`, `retry`, `sessionVerifyError`, `registerPage.errors.passwordLong`, updated `6–72` `registerPage.rules.length`, `loginPage.errors.emailRequired`, `loginPage.errors.emailInvalid`, `loginPage.errors.passwordRequired`) with 100% bilingual parity in `src/i18n.ts`

**Checkpoint**: Foundation ready — typed `authApi`, `5xx` error normalization, extended `AuthContextValue`, and full `tr`/`en` keys are in place so all user story phases can proceed cleanly.

---

## Phase 3: User Story 1 - New Shopper Registration Journey (Priority: P1) 🎯 MVP

**Goal**: Provide a self-service registration screen with full backend parity (`6–72` chars, uppercase, digit, special char), live password-strength checklist, accessible show/hide toggle, trimmed/lowercased email normalization, re-entrant double-submit protection, localized `409` conflict handling, and redirect to `/login` with a confirmation banner.

**Independent Test**: Open `/register`, test empty/invalid/over-72-char inputs to verify localized inline errors and live checklist updates, submit valid registration to verify single-submission lock and redirect to `/login` with success banner, and simulate `409 Conflict` to confirm localized `errorEmailExists` toast.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST and verify they FAIL before applying US1 remediations.**

- [x] T012 [P] [US1] Create `src/utils/validators.test.ts` testing `MIN_PASSWORD_LENGTH = 6`, `MAX_PASSWORD_LENGTH = 72`, `normalizeEmail`, `checkPasswordRules` (6–72 length bounds, Unicode uppercase/digit/special), `validateRegister`, `validateLogin`, and generalized `hasErrors`
- [x] T013 [P] [US1] Create `src/pages/Register.test.tsx` testing live password checklist updates, password toggle `aria-label`, client validation & clear-on-edit (including `>72` chars), normalized email submission, re-entrant double-submit locking, `409` localized conflict toast, and redirect to `/login` with `state.registered`

### Implementation for User Story 1

- [x] T014 [US1] Implement baseline registration screen (first/last name, email, password with show/hide toggle, live checklist, clear-on-edit, `409` toast, redirect to `/login`) in `src/pages/Register.tsx`
- [x] T015 [US1] Add `MAX_PASSWORD_LENGTH = 72`, `normalizeEmail`, `LoginFieldErrors`, `validateLogin`, generalized `hasErrors`, and `6–72` `PasswordRuleResult.length` check alongside `PasswordRuleResult.uppercase`, `PasswordRuleResult.number`, and `PasswordRuleResult.special` per `data-model.md` in `src/utils/validators.ts`
- [x] T016 [US1] Update `src/pages/Register.tsx` to enforce `if (loading) return;` re-entrant double-submit guard, submit `normalizeEmail(email)` and `fullName(firstName, lastName)`, display `6–72` length requirement in the live checklist, and redirect authenticated users only when `Boolean(token && user)`

**Checkpoint**: User Story 1 is independently functional and verified — registration validation and email normalization match the backend 1-for-1.

---

## Phase 4: User Story 2 - User Sign-In & Intended-Destination Redirect (Priority: P1)

**Goal**: Provide a validated sign-in screen that enforces local email/password validation before network submission, normalizes email to trimmed lowercase, locks duplicate submissions, maps invalid credentials to localized `errorEmailPassword`, and redirects strictly to safe relative in-app destinations (`state.from` or `/products`).

**Independent Test**: Submit empty/malformed credentials on `/login` (confirming inline errors without network request), submit invalid credentials (confirming `errorEmailPassword` toast and button unlock), sign in from a protected redirect (`state.from`) and from unsafe `//evil.example` / `https://evil.example` targets (confirming safe redirect), and verify already-authenticated redirect.

### Tests for User Story 2 ⚠️

- [x] T017 [P] [US2] Create `src/pages/Login.test.tsx` testing localized inline client validation (`validateLogin`) & clear-on-edit (no network call on invalid input), `normalizeEmail` submission, re-entrant double-submit lock, `401` `errorEmailPassword` toast, registered banner dismissal, safe relative `state.from` redirect, unsafe `//evil.example`/`https://evil.example` fallback to `/products`, and confirmed-session redirect

### Implementation for User Story 2

- [x] T018 [US2] Implement baseline sign-in screen with `resolveRedirect` relative-path whitelist, registration confirmation banner, and `401` localized error mapping in `src/pages/Login.tsx`
- [x] T019 [US2] Wire `validateLogin`, `fieldErrors` state with clear-on-edit on `<TextField>`, `if (loading) return;` re-entrant guard, `normalizeEmail(email)` submission, and `Boolean(token && user)` authenticated redirect check in `src/pages/Login.tsx`

**Checkpoint**: User Stories 1 and 2 work independently — shoppers and administrators can register and sign in with full localized validation and safe redirect handling.

---

## Phase 5: User Story 3 - Session Restoration, Automatic Refresh & Explicit Sign-Out (Priority: P1)

**Goal**: Restore sessions on reload via cancellable `authApi.getMe`, coalesce concurrent `401`s into a single transparent `/auth/refresh` replay, sign out locally on confirmed auth failures without redundant `/auth/logout` calls, preserve the local session with a retryable error state on transient network/`5xx` failures, and execute clean best-effort explicit logout.

**Independent Test**: Reload with a stored token (verifying `/auth/me` restore), trigger concurrent `401`s (verifying single `/auth/refresh` and replay), simulate refresh failure (verifying local cleanup + `sessionExpired` toast without `/auth/logout`), simulate network/`503` failure on `/auth/me` (verifying token preservation + `retrySession()` recovery), and trigger explicit sign-out.

### Tests for User Story 3 ⚠️

- [x] T020 [P] [US3] Create `src/api/authApi.test.ts` verifying typed payloads, endpoints, and `AbortSignal` forwarding for `register`, `login`, `logout`, and `getMe`
- [x] T021 [P] [US3] Create `src/api/axiosInstance.test.ts` verifying Bearer header attachment, single coalesced `POST /auth/refresh` across concurrent `401`s, `_retry` single-replay limit, `auth:token-refreshed` and `auth:session-expired` events, bypass for `/auth/login`/`/auth/refresh`/`/auth/logout`, and `toApiError` mapping for `500`/`502`/`503`/`504` and network errors
- [x] T022 [P] [US3] Create `src/context/AuthProvider.test.tsx` verifying reload `/auth/me` restoration with `AbortController`, confirmed `401`/`404` local sign-out, transient `NETWORK_ERROR`/`SERVER_ERROR` session preservation + `retrySession()` recovery, `auth:session-expired` cleanup without redundant `/auth/logout`, and clean explicit `logout()` ordering

### Implementation for User Story 3

- [x] T023 [US3] Refactor `src/context/AuthProvider.tsx` to delegate all auth calls to `authApi` (passing `AbortController.signal` to `getMe`), skip redundant `/auth/me` immediately after `login()`, add `clearLocalSession()`, preserve `token` and set `sessionError` + `retrySession()` on `NETWORK_ERROR`/`SERVER_ERROR` while signing out on `UNAUTHORIZED`/`NOT_FOUND`, avoid redundant `/auth/logout` on `auth:session-expired`, and guard concurrent explicit `logout()` invocations

**Checkpoint**: User Story 3 is independently verified — session persistence, coalesced silent refresh, transient-failure resilience, and explicit sign-out all match `data-model.md`'s session state machine.

---

## Phase 6: User Story 5 - Role-Gated Navigation & Route Protection (Priority: P1)

**Goal**: Enforce strict fail-closed role-gated route protection (`CUSTOMER` on `/cart`, `/orders`, `/addresses`; `ADMIN` on `/categories`, `/admin/orders`, `/admin/payments`, `/stocks`, `/users`; any authenticated user on `/profile`) and accurate persona-gated navigation menus without role flash.

**Independent Test**: Navigate directly to public, `CUSTOMER`-only, `ADMIN`-only, and `/profile` routes as Guest, `CUSTOMER`, `ADMIN`, and unresolved/transient-error sessions; confirm `FullScreenLoader`, fail-closed blocking, localized `errorForbidden` redirect to `/products`, transient error retry panel, and accurate desktop/mobile navigation links.

### Tests for User Story 5 ⚠️

- [x] T024 [P] [US5] Create `src/components/ProtectedRoute.test.tsx` verifying `FullScreenLoader` (`role="status"`), guest redirect to `/login` preserving `state.from`, transient `sessionError` retry/sign-out panel without rendering children, fail-closed block when `allowedRoles` is set and `user === null`, `CUSTOMER` blocked from `ADMIN` routes, and `ADMIN` blocked from `CUSTOMER` routes (`/cart`, `/orders`, `/addresses`) with localized `errorForbidden` toast
- [x] T025 [P] [US5] Create `src/components/Navbar.test.tsx` verifying Guest, unresolved-session, `CUSTOMER`, and `ADMIN` menu items, logout redirect and mobile drawer close, localized `aria-label` attributes, and `Escape` key dismissal

### Implementation for User Story 5

- [x] T026 [US5] Implement baseline route shell split (`AuthLayout` on `/login`/`/register`, sticky `Navbar` elsewhere), catch-all `* -> /products` redirect, `ADMIN` route guards, and `AccountPlaceholder` views in `src/App.tsx`
- [x] T027 [US5] Add `allowedRoles={["CUSTOMER"]}` to `/cart`, `/orders`, and `/addresses` routes in `src/App.tsx`
- [x] T028 [US5] Harden `src/components/ProtectedRoute.tsx` to fail closed whenever `allowedRoles` is provided and `!user`, render an accessible localized retryable error panel (`role="alert"` with `retrySession()` and `logout()`) when `sessionError && !user`, and emit `errorForbidden` toast + `replace` redirect to `/products` strictly once per unauthorized navigation
- [x] T029 [US5] Guard `src/components/Navbar.tsx` so `CUSTOMER` menu links render only when `user?.role === "CUSTOMER"` (eliminating role-menu flash before `/auth/me` resolves) and keep logout ordering clean with mobile menu closure

**Checkpoint**: All P1 stories (US1, US2, US3, US5) are complete — route guards fail closed and Client route permissions align 100% with Backend RBAC.

---

## Phase 7: User Story 4 - Authenticated Account Profile View (Priority: P2)

**Goal**: Render an authenticated profile page displaying avatar initial, display name, email, complete role-specific shortcuts (including `/categories` for `ADMIN`), and explicit loading and retryable error states.

**Independent Test**: Open `/profile` as `CUSTOMER` (verifying `/cart`, `/orders`, `/addresses`), as `ADMIN` (verifying `/categories`, `/admin/orders`, `/admin/payments`, `/stocks`, `/users`), and under loading and transient `sessionError` states (verifying `role="status"` and retryable `role="alert"`).

### Tests for User Story 4 ⚠️

- [x] T030 [P] [US4] Create `src/pages/Profile.test.tsx` verifying loading state (`role="status"`), transient `sessionError` retryable alert (`role="alert"` calling `retrySession`), `CUSTOMER` identity & links (`/cart`, `/orders`, `/addresses`), and `ADMIN` identity & complete links (`/categories`, `/admin/orders`, `/admin/payments`, `/stocks`, `/users`)

### Implementation for User Story 4

- [x] T031 [US4] Implement baseline profile identity card (avatar initial, display name, email) and initial shortcut links in `src/pages/Profile.tsx`
- [x] T032 [US4] Add explicit `loading` (`role="status"`) and retryable `sessionError` (`role="alert"` with `retrySession()`) states and add the missing `/categories` admin shortcut link in `src/pages/Profile.tsx`

**Checkpoint**: User Story 4 is independently verified — `/profile` covers all Constitution Principle II async states and complete role shortcuts.

---

## Phase 8: User Story 6 - Bilingual Localization & Responsive Application Shell (Priority: P2)

**Goal**: Guarantee 100% `tr`/`en` bilingual parity, responsive overflow-free shell layouts across mobile/tablet/desktop viewports, keyboard-accessible mobile drawer (`Escape` close), localized `aria-label`s, visible `focus-visible:` rings, and a clear catalog return link from `AuthLayout`.

**Independent Test**: Toggle `TR`/`EN` on storefront and auth screens (confirming immediate translation and `aria-pressed`), click brand link in `AuthLayout` (confirming navigation to `/products`), operate header and mobile menu via keyboard (`Tab`, `Enter`, `Escape`), and verify zero horizontal overflow at `375px`, `768px`, and `1280px+`.

### Tests for User Story 6 ⚠️

- [x] T033 [P] [US6] Add bilingual `tr`/`en` switching (`aria-pressed`, translated labels/errors), unsupported-locale `tr` fallback, and `AuthLayout` brand `<Link to="/products">` assertions in `src/components/Navbar.test.tsx` and `src/pages/Login.test.tsx`

### Implementation for User Story 6

- [x] T034 [P] [US6] Implement `i18next` `tr`/`en` setup (`fallbackLng: "tr"`) in `src/i18n.ts` and accessible `LanguageSwitcher` (`role="group"`, `aria-pressed`) in `src/components/LanguageSwitcher.tsx`
- [x] T035 [P] [US6] Add localized `aria-label` to profile avatar `<Link>` and mobile menu `<button>`, add `Escape` key handler to close the open mobile drawer, and add `focus-visible:` focus rings across navigation links and buttons in `src/components/Navbar.tsx`
- [x] T036 [P] [US6] Wrap the top brand emblem and title in `<Link to="/products">` with a visible `focus-visible:` focus ring in `src/components/AuthLayout.tsx`

**Checkpoint**: All 6 user stories (US1–US6) are independently implemented and verified.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Final i18n parity audit, static/unit quality gates, and responsive/keyboard verification across viewports and locales.

- [x] T037 [P] Audit `src/i18n.ts` for 100% `tr`/`en` key parity and verify zero raw `fetch`, unconfigured `axios`, or `any` types exist in Phase 1 auth and shell modules
- [x] T038 Run mandatory Client quality gates (`npm run lint`, `npm run build`, and `npm test`) and verify zero errors, warnings, or failing/skipped tests
- [ ] T039 Perform manual responsive (`375px`, `768px`, `1280px+`), keyboard-navigation, and bilingual (`tr`/`en`) smoke verification across `/login`, `/register`, `/profile`, and role-gated navigation routes *(pending manual live-browser verification)*

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Complete (`T001`–`T003`).
- **Foundational (Phase 2)**: Remaining tasks `T007`–`T011` BLOCK user story implementation (`T007` before `T008`/`T009`; `T007`, `T010`, `T011` can run in parallel).
- **User Stories (Phases 3–8)**: Depend on Phase 2 completion. Note that `T015` (`src/utils/validators.ts`) also unlocks `T019` (`src/pages/Login.tsx`), and `T023` (`AuthProvider.tsx`) unlocks `T028` (`ProtectedRoute.tsx`) and `T032` (`Profile.tsx`) runtime retry behavior.
- **Polish (Phase 9)**: Depends on all desired user stories (`T037` → `T038` → `T039`).

### User Story Dependencies

- **US1 (P1)**: Depends on Phase 2 (`T007`, `T008`, `T011`); `T015` (`validators.ts`) feeds both `Register.tsx` (`T016`) and `Login.tsx` (`T019`).
- **US2 (P1)**: Depends on Phase 2 + `T015` (`validateLogin` & `normalizeEmail`).
- **US3 (P1)**: Depends on Phase 2 (`T008`, `T009`, `T010`).
- **US5 (P1)**: Depends on Phase 2 + `T023` (`sessionError` / `retrySession` in `AuthProvider`).
- **US4 (P2)**: Depends on Phase 2 + `T023` (`loading` / `sessionError` / `retrySession`).
- **US6 (P2)**: Depends on Phase 2 (`T011` i18n keys); `T035` (`Navbar.tsx`) and `T036` (`AuthLayout.tsx`) are parallelizable.

### Parallel Opportunities

```bash
# Phase 2 parallel foundation batch:
Task: "T007 Add auth DTO interfaces in src/types/api.ts"
Task: "T010 Extend AuthContextValue in src/context/authContextValue.ts"
Task: "T011 Add missing tr/en keys in src/i18n.ts"

# Phase 5 (US3) parallel test authoring:
Task: "T020 Create src/api/authApi.test.ts"
Task: "T021 Create src/api/axiosInstance.test.ts"
Task: "T022 Create src/context/AuthProvider.test.tsx"

# Phase 8 (US6) parallel shell a11y fixes:
Task: "T035 Add Navbar a11y labels, Escape close & focus rings"
Task: "T036 Make AuthLayout brand a Link to /products with focus ring"
```

---

## Implementation Strategy

### MVP First (Phase 2 + P1 Core: US1, US2, US3, US5)
1. Complete Phase 2 foundational contracts (`T007`–`T011`).
2. Complete `US1` (`validators.ts` + `Register.tsx`) and `US2` (`Login.tsx`) with unit/component tests.
3. Complete `US3` (`AuthProvider.tsx` + `authApi`/`axiosInstance` tests) and `US5` (fail-closed `ProtectedRoute.tsx` + `App.tsx` `CUSTOMER` guards + `Navbar.tsx` role guard).
4. Validate end-to-end auth, silent refresh, transient-error resilience, and `CUSTOMER`/`ADMIN` route protection.

### Incremental Delivery (P2 & Polish)
5. Complete `US4` (`Profile.tsx` loading/error states + `/categories` shortcut + tests).
6. Complete `US6` (`Navbar.tsx` and `AuthLayout.tsx` accessibility polish + bilingual tests).
7. Execute Phase 9 audit and mandatory quality gates (`npm run lint`, `npm run build`, `npm test`).

---

## Summary Count

| Phase / Story | Completed `[x]` | Remaining `[ ]` | Total |
|---------------|----------------:|----------------:|------:|
| Phase 1: Setup | 3 | 0 | 3 |
| Phase 2: Foundational | 8 | 0 | 8 |
| Phase 3: US1 — New Shopper Registration Journey (P1) | 5 | 0 | 5 |
| Phase 4: US2 — User Sign-In & Intended-Destination Redirect (P1) | 3 | 0 | 3 |
| Phase 5: US3 — Session Restoration, Automatic Refresh & Explicit Sign-Out (P1) | 4 | 0 | 4 |
| Phase 6: US5 — Role-Gated Navigation & Route Protection (P1) | 6 | 0 | 6 |
| Phase 7: US4 — Authenticated Account Profile View (P2) | 3 | 0 | 3 |
| Phase 8: US6 — Bilingual Localization & Responsive Application Shell (P2) | 4 | 0 | 4 |
| Phase 9: Polish & Cross-Cutting Concerns | 2 | 1 | 3 |
| **Total (Client)** | **38** | **1** | **39** |

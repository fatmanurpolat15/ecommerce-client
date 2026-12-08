<!--
Sync Impact Report
==================
Version change: 1.0.0 → 1.1.0
Modified principles:
  - I. Centralized API Service Layer & Backend Contract Alignment (updated domain model examples and AbortController hook references to reflect shipped product detail, stock, and cart modules)
  - III. Centralized Currency & Money Formatting (updated to codify `src/utils/currency.ts` as the active centralized formatter; removed stale `ProductCard.tsx` colocation note)
Modified sections:
  - Technology Stack & Architectural Constraints (added Vitest + Testing Library testing stack, `/products/:id` public route, and updated `src/` layout)
  - Development Workflow & Quality Gates (promoted `npm test` (`vitest run`) to a mandatory local & CI quality gate and updated Automated Testing Policy and PR checklist)
  - Governance (updated Baseline Debt Tracking to remove resolved currency utility and test harness items)
Added sections:
  - None
Removed sections:
  - None
Resolved TODOs (since v1.0.0):
  - TODO(CURRENCY_UTILITY): Resolved — `formatProductPrice` and `DEFAULT_CURRENCY` now live in `src/utils/currency.ts` and are imported by all consumers.
  - TODO(TEST_HARNESS): Resolved — Vitest (`vitest.config.ts`), `jsdom`, and Testing Library (`src/test/setup.ts`) are installed and enforced via `npm test`.
Follow-up TODOs (tracked outside this governance-only change):
  - TODO(API_SERVICES): Typed domain modules now exist for `productApi.ts`, `stockApi.ts`, and `cartApi.ts`; encapsulate remaining direct `api.get` / `api.post` calls in `src/hooks/useProducts.ts` and `src/context/AuthProvider.tsx` inside domain modules under `src/api/`.
  - TODO(A11Y_I18N_AUDIT): Localize remaining hardcoded `aria-label` strings in `ActiveFilterBadges.tsx`, `MobileFilterDrawer.tsx`, and `Pagination.tsx` via `src/i18n.ts`.
-->

# E-Commerce Client (TechCart) Constitution

## Core Principles

### I. Centralized API Service Layer & Backend Contract Alignment

All network communication with the backend MUST pass through the centralized Axios client
(`src/api/axiosInstance.ts`) and typed domain service modules under `src/api/`. UI components
(`src/pages/`, `src/components/`) MUST NOT invoke raw `fetch` or unconfigured `axios` instances
directly.

- **Single HTTP Client & Environment Config**: Base URL resolution MUST remain centralized in
  `src/api/axiosInstance.ts` (`import.meta.env.VITE_API_URL ?? "/api/v1"`, with `/api` proxied
  to `http://localhost:8080` in `vite.config.ts`) with `withCredentials: true` enabled for
  cookie-backed session refresh.
- **1-to-1 Backend Contract Alignment**: Request payloads, query parameters, paginated envelopes
  (`Page<T>`), domain models (`Product`, `StockResponse`, `AddToCartRequest`, `Category`, `User`,
  `UserRole`), and error bodies (`ApiErrorResponse`) defined under `src/types/` MUST match the
  backend API contract strictly. Untyped `any` responses or silent shape guessing are PROHIBITED.
- **Centralized Auth Lifecycle & Error Normalization**: Bearer token attachment, `401` token
  refresh queueing (`/auth/refresh`), session expiry events (`auth:token-refreshed`,
  `auth:session-expired`), and error mapping (`toApiError`, `apiErrorMessage`) MUST remain
  centralized in `src/api/` and `src/context/AuthProvider.tsx`.
- **Request Cancellation**: Read-only `GET` data-fetching hooks triggered by navigation, search,
  pagination, or filters MUST pass an `AbortController` signal to cancel stale in-flight requests
  (following `src/hooks/useProducts.ts` and `src/hooks/useProductDetail.ts`). Mutating requests
  (`POST`, `PUT`, `PATCH`, `DELETE`—especially cart, checkout, order, and payment actions) MUST
  NOT be aborted via `AbortController` on unmount or re-trigger; they MUST instead rely on
  in-flight double-submit locking and `Idempotency-Key` protection (Principle IV).

**Rationale**: Centralizing transport, auth refresh, cancellation, and DTO types prevents
contract drift with the backend, eliminates duplicated error handling, and avoids race
conditions across catalog and checkout flows.

### II. Complete Asynchronous UI State Coverage

Every asynchronous view, drawer, modal, or data-fetching flow MUST explicitly handle and render
all four lifecycle states: `loading`, `empty`, `error`, and `success`.

- **Loading State**: Async views MUST display immediate, layout-stable loading feedback (such
  as skeleton cards matching the rendered grid in `src/pages/Products.tsx` or status loaders
  using `role="status"` in `src/components/ProtectedRoute.tsx`).
- **Empty State**: Views that receive zero records (empty search results, empty cart, no
  orders, no saved addresses) MUST render an explicit localized empty state explaining the
  condition and SHOULD offer a clear next action (e.g., reset filters or browse products).
- **Error State**: Failed fetches and mutations MUST display a localized, user-facing error
  message derived through `apiErrorMessage` (via inline `role="alert"` banners or `sonner`
  toasts) and MUST provide a recovery or retry path rather than leaving a blank or stuck UI.
- **No Silent Failures on Critical Paths**: Swallowing errors with empty `.catch()` handlers
  MUST NOT be used for user-visible data or state-changing mutations. If a non-critical
  auxiliary request intentionally degrades gracefully, its fallback state MUST be explicit.

**Rationale**: E-commerce shoppers abandon storefronts when pages stall, go blank, or fail
without explanation. Explicit async state handling ensures predictable UX under slow networks
or backend failures.

### III. Centralized Currency & Money Formatting

Every monetary value rendered in the UI—including product prices, price filter ranges, cart
line totals, discounts, shipping costs, taxes, order totals, and payment summaries—MUST be
formatted through a single centralized currency formatting utility under `src/utils/`.

- **Single Formatting Utility**: Formatting MUST use `formatProductPrice` in
  `src/utils/currency.ts`, backed by `Intl.NumberFormat` aligned with the active `i18n` locale
  (`tr-TR` for `tr`, `en-US` for `en`), accepting the backend-supplied ISO 4217 `currency` code
  with `DEFAULT_CURRENCY = "TRY"` as the sole fallback.
- **Prohibition on Ad-Hoc Formatting**: Inline string concatenation (e.g., `` `${price} TL` ``),
  scattered `.toFixed()` calls, or duplicate `Intl.NumberFormat` instantiations inside UI
  components are PROHIBITED. All UI consumers (`ProductCard.tsx`, `ProductDetail.tsx`,
  `ActiveFilterBadges.tsx`, `ProductStatusMessage.tsx`, and all future cart/checkout/order views)
  MUST import formatting helpers from `src/utils/currency.ts`.
- **Backend Monetary Authority**: The client MUST treat backend-returned prices, currency codes,
  and totals as authoritative and MUST NOT compute independent binding financial totals for
  checkout or payment submission.

**Rationale**: Consistent, locale-aware currency formatting prevents rounding discrepancies,
mismatched currency symbols, and user distrust during price comparison and checkout.

### IV. Form Validation & Double-Submit Protection

All user-input forms MUST enforce structured client-side validation and clear server-error
mapping, and all mutating e-commerce actions MUST prevent duplicate submissions.

- **Structured Client Validation**: Form validation logic MUST live in pure, reusable functions
  under `src/utils/` (following `src/utils/validators.ts`). Forms MUST use `noValidate` with
  localized inline field errors rendered through accessible controls (such as `TextField` with
  `aria-invalid`, `aria-describedby`, and `role="alert"`), clearing field errors upon user
  correction.
- **Backend Error Mapping**: Server-side validation, authorization, and conflict responses
  (`400`, `401`, `403`, `409`, `422`) MUST be mapped via `apiErrorMessage` to clear, localized
  field-level or form-level feedback.
- **Mandatory Double-Submit Protection**: Every mutating cart, account, checkout, and payment
  action (add to cart, update item quantity, remove item, apply/remove coupon, save address,
  place order, submit payment) MUST lock execution while in flight:
  - The triggering button MUST be disabled (`disabled={isSubmitting}`) with visible pending
    feedback until the request settles in a `finally` block.
  - The submission handler MUST also guard against re-entrant invocations while a request is
    active (preventing double execution from rapid clicks or keyboard `Enter` repeats).
- **Idempotency Propagation**: Order placement and payment execution requests MUST propagate an
  idempotency key header (e.g., `Idempotency-Key`) whenever supported or required by the
  backend contract, reusing the same key across retries of an identical attempt and generating
  a new key only when cart or payment inputs change.

**Rationale**: Unvalidated inputs waste round trips and confuse users, while unprotected cart
and checkout buttons risk duplicate orders, inconsistent cart quantities, or double charges.

### V. Responsive Design & Foundational Accessibility (a11y)

All pages and core e-commerce workflows MUST be responsive across mobile, tablet, and desktop
viewports and MUST satisfy foundational accessibility requirements.

- **Responsive Layouts**: Interfaces MUST be built mobile-first with Tailwind CSS v4
  breakpoints (`sm`, `md`, `lg`, `xl`), maintaining usable layouts without horizontal overflow,
  clipped text, or unreachable actions (following the responsive patterns in `Navbar.tsx`,
  `Products.tsx`, and `MobileFilterDrawer.tsx`).
- **Semantic HTML & Landmarks**: Pages MUST use semantic HTML elements (`<header>`, `<nav>`,
  `<main>`, `<aside>`, `<form>`, `<button>`, `<a>`, `<ul>`/`<li>`) and a logical heading
  hierarchy (`<h1>` through `<h3>`) without skipping levels. Interactive actions MUST use
  native `<button>` or `<Link>`/`<a>` elements rather than clickable `<div>` elements.
- **Keyboard Navigation & Focus Visibility**: All interactive elements, dropdowns, modals, and
  drawers MUST be fully operable by keyboard (`Tab`, `Shift+Tab`, `Enter`, `Space`, and
  `Escape` dismissal as implemented in `MobileFilterDrawer.tsx`) with clearly visible focus
  indicators (`focus:` / `focus-visible:` rings).
- **Labels, ARIA & Live Regions**: Every form control MUST have a programmatic `<label htmlFor>`
  or localized `aria-label`. Validation errors MUST use `role="alert"` and `aria-describedby`;
  loading indicators MUST use `role="status"`; toggle and disclosure controls MUST expose
  `aria-expanded`, `aria-controls`, or `aria-pressed`; decorative SVGs MUST include
  `aria-hidden="true"`.
- **Media, Contrast & Motion**: Product and informational images MUST include meaningful `alt`
  attributes (using `alt=""` only for decorative visuals). Text and controls on the dark
  glassmorphism palette (`bg-slate-950`, `bg-slate-900/60`) MUST preserve readable contrast,
  and animations MUST respect `@media (prefers-reduced-motion: reduce)` (`src/index.css`).

**Rationale**: E-commerce traffic is predominantly mobile and serves diverse users across
assistive technologies; foundational responsiveness and accessibility protect both conversion
and usability.

### VI. Strict TypeScript, Localization & Modular Frontend Architecture

Codebase quality, bilingual UX, and maintainable module boundaries MUST be preserved as new
features replace existing placeholder routes.

- **Strict TypeScript**: Code MUST compile cleanly under `tsconfig.app.json` (`strict: true`,
  `noUnusedLocals: true`, `noUnusedParameters: true`, `verbatimModuleSyntax: true`,
  `erasableSyntaxOnly: true`, `noFallthroughCasesInSwitch: true`). Type assertions MUST be
  minimized and justified; `any` MUST NOT be introduced in new code.
- **Complete Internationalization**: All user-visible text—labels, buttons, placeholders,
  validation errors, toast messages, and `aria-label` strings—MUST be defined in `src/i18n.ts`
  with complete parity across all supported locales (`tr` fallback and `en`).
- **Role-Aware Routing**: Authenticated and role-restricted routes MUST be wrapped with
  `ProtectedRoute` (`src/components/ProtectedRoute.tsx`) specifying `allowedRoles`
  (`"CUSTOMER"` or `"ADMIN"`). Client route guards improve UX but MUST never be treated as a
  substitute for backend authorization.
- **URL & Module Discipline**: Shareable catalog filters and search state MUST use URL query
  parameters (`useSearchParams`) as the single source of truth (`src/hooks/useProducts.ts`,
  `src/utils/productFilters.ts`). Business logic MUST reside in `src/api/`, `src/hooks/`,
  `src/context/`, and `src/utils/`, keeping `src/pages/` and `src/components/` focused on
  composition and presentation.

**Rationale**: Enforcing strict typing, bilingual parity, and clean separation of concerns
prevents regressions as cart, checkout, order, and admin modules expand.

## Technology Stack & Architectural Constraints

All implementation work MUST adhere to the existing repository stack and directory conventions
unless an amendment or approved architectural plan explicitly introduces a new dependency.

- **Core Runtime & Build**: React 19 (`react`, `react-dom`), TypeScript 6 (`~6.0.2`, ESM),
  Vite 8 (`vite`, `@vitejs/plugin-react`), managed with `npm` (`package-lock.json`).
- **Routing**: React Router v7 (`react-router-dom`) with `BrowserRouter` in `src/main.tsx` and
  centralized route definitions in `src/App.tsx`. Public routes (`/products`, `/products/:id`,
  `/login`, `/register`), authenticated customer routes (`/profile`, `/cart`, `/orders`,
  `/addresses`), and admin routes (`/admin/orders`, `/admin/payments`, `/categories`, `/stocks`,
  `/users`) MUST preserve the `AuthLayout` vs. `Navbar` shell split.
- **Networking**: Axios (`axios`) via `src/api/axiosInstance.ts` with `VITE_API_URL ?? "/api/v1"`
  and Vite dev proxy `/api` → `http://localhost:8080`.
- **State Management**: React Context (`src/context/AuthProvider.tsx`) for session/auth state,
  custom hooks (`src/hooks/`) with `useSearchParams` for URL-synced feature state, and local
  React state for view state. New global state or data-fetching libraries MUST NOT be added
  without documented complexity justification in a feature plan.
- **Styling & Feedback**: Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`) with custom
  keyframes and reduced-motion rules in `src/index.css`; toast notifications via `sonner`
  (`<Toaster theme="dark" position="top-center" richColors closeButton />`).
- **Internationalization**: `i18next`, `react-i18next`, and `i18next-browser-languagedetector`
  configured in `src/i18n.ts` (`tr` fallback, `en` supported).
- **Linting**: ESLint 10 flat config (`eslint.config.js`) enforcing `@eslint/js`,
  `typescript-eslint`, `eslint-plugin-react-hooks`, and `eslint-plugin-react-refresh`.
- **Testing**: Vitest 5 (`vitest`, `vitest.config.ts`) with `jsdom`, `@testing-library/react`,
  `@testing-library/jest-dom`, and `@testing-library/user-event` (`src/test/setup.ts`), executed
  via `npm test` (`vitest run`).
- **Canonical `src/` Layout**:
  - `src/api/`: Axios singleton, error normalization/localization, and typed domain API modules
    (`productApi.ts`, `stockApi.ts`, `cartApi.ts`).
  - `src/types/`: Backend-aligned TypeScript DTO and pagination interfaces (`api.ts`).
  - `src/context/`: Shared React contexts and consumer hooks (`AuthProvider`, `useAuth`).
  - `src/hooks/`: Feature-level stateful hooks (`useProducts.ts`, `useProductDetail.ts`, future
    cart/order hooks).
  - `src/utils/`: Pure utilities (validation, URL/filter helpers, category labels, centralized
    currency formatting in `currency.ts`).
  - `src/components/`: Reusable UI components, layout shells, and route guards.
  - `src/pages/`: Route-level pages replacing `AccountPlaceholder` as features ship.
  - `src/test/`: Shared Vitest/Testing Library setup (`setup.ts`), alongside colocated `*.test.ts`
    and `*.test.tsx` unit and component suites.

## Development Workflow & Quality Gates

Every change MUST pass the repository's static quality gates, automated test suite, and
constitutional review checks before merge.

- **Mandatory Local & CI Checks**:
  - `npm run lint` (`eslint .`) MUST exit with zero errors and no React Hooks or React Refresh
    violations.
  - `npm run build` (`tsc -b && vite build`) MUST complete with zero TypeScript compilation or
    bundling errors.
  - `npm test` (`vitest run`) MUST pass with zero failing or skipped critical-path tests.
- **Automated Testing Policy**: Vitest (`vitest.config.ts`) and React Testing Library
  (`src/test/setup.ts`) are active and mandatory for all new or modified features. Automated tests
  MUST cover centralized currency formatting, pure validators/utilities, typed domain API modules
  and error/refresh handling, double-submit guards, `loading`/`empty`/`error`/`success` UI states,
  and core catalog, cart, and checkout user journeys. In addition to passing `npm test`, PRs
  introducing or altering UI flows SHOULD include manual verification across mobile, tablet, and
  desktop viewports, both `tr` and `en` locales, and keyboard navigation.
- **Pull Request Compliance Checklist**: Reviewers MUST verify that:
  1. Zero direct `fetch` or raw `axios` calls exist inside `src/pages/` or `src/components/`.
  2. All API request/response types in `src/types/` match the backend contract.
  3. Every async view renders `loading`, `empty`, and `error` states with recovery paths.
  4. All monetary amounts use `formatProductPrice` from `src/utils/currency.ts`.
  5. All forms validate client-side, surface localized server errors, and protect mutating
     cart/checkout buttons against double submission.
  6. All new UI strings and `aria-label` attributes exist in both `tr` and `en` in `src/i18n.ts`.
  7. Responsive layout and keyboard/a11y basics (labels, focus rings, alt text, live regions)
     are verified.
  8. Automated tests cover affected utilities, domain API modules, async UI states, and mutation
     guards, and `npm test` passes cleanly.

## Governance

This constitution is the authoritative governance baseline for `ecommerce-client` and
supersedes conflicting ad-hoc coding conventions.

- **Compliance Verification**: Every feature specification, implementation plan (Constitution
  Check gate), task breakdown, and pull request MUST verify compliance with all six Core
  Principles. Any temporary deviation MUST be explicitly justified, scoped, and tracked with a
  remediation plan before merge.
- **Amendment Procedure**: Modifying this constitution requires a documented amendment proposal
  describing the rationale and impact, review and approval in version control, an updated
  version number and `Last Amended` ISO date, and a migration plan for any newly non-compliant
  code.
- **Versioning Policy**: This document follows Semantic Versioning (`MAJOR.MINOR.PATCH`):
  - `MAJOR`: Backward-incompatible governance changes, principle removals, or breaking
    redefinitions.
  - `MINOR`: Addition of a new principle or section, or material expansion of normative rules.
  - `PATCH`: Clarifications, wording refinements, or typo fixes that do not alter requirements.
- **Baseline Debt Tracking**: Remaining pre-existing baseline gaps (such as wrapping direct `api`
  calls in `src/hooks/useProducts.ts` and `src/context/AuthProvider.tsx` inside typed domain
  service modules under `src/api/`, localizing remaining hardcoded `aria-label` strings in
  `ActiveFilterBadges.tsx`, `MobileFilterDrawer.tsx`, and `Pagination.tsx`, and expanding Vitest
  coverage to pre-existing modules such as `validators.ts`, `axiosInstance.ts`, and
  `AuthProvider.tsx`) MUST be resolved incrementally as affected areas are modified or via
  dedicated follow-up tasks.

**Version**: 1.1.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-07

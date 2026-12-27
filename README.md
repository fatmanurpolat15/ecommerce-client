# TechCart — E-Commerce React Client

A modern, bilingual (`TR` / `EN`) dark-glassmorphism React + TypeScript storefront aligned 1-to-1 with the Spring Boot E-Commerce Backend API (`/api/v1`).

---

## Tech Stack

- **Core:** React `19.2`, TypeScript `~6.0` (`strict` mode), Vite `8.3`
- **Routing:** React Router `v7` (`BrowserRouter`, fail-closed role-aware `ProtectedRoute`)
- **Networking & Auth:** Centralized Axios client (`src/api/axiosInstance.ts`), `withCredentials: true`, coalesced `401` silent token refresh queue (`/auth/refresh`), `AbortController` cancellation on `GET` flows, typed domain API modules (`src/api/`)
- **State Management:** React Context (`AuthProvider`), URL query parameters as single source of truth (`useSearchParams`), local component state
- **Styling & Notifications:** Tailwind CSS `v4` (`@tailwindcss/vite`), `prefers-reduced-motion` support, `sonner` toast notifications
- **Internationalization (i18n):** `i18next` + `react-i18next` + `i18next-browser-languagedetector` (`tr` fallback + `en`, 100% key parity)
- **Code Quality & Testing:** ESLint `10` flat config, Vitest `5` + React Testing Library + `@testing-library/user-event` + `@testing-library/jest-dom` + `jsdom` (**148 automated tests**)

---

## Development Roadmap

- [x] **Phase 1 — Project Setup, Auth & RBAC (1.1–1.7)**
  - Vite + TypeScript + Tailwind CSS v4 + ESLint + Vitest setup
  - Centralized Axios client, `authApi.ts`, coalesced `401` silent token refresh, and transient `5xx`/network resilience (`retrySession`)
  - Registration & Sign-In forms (`6–72` password complexity parity, email normalization, double-submit protection, safe `state.from` redirect)
  - Fail-closed `ProtectedRoute` (`CUSTOMER` vs `ADMIN`), role-flash-free responsive `Navbar`, `Profile` page, and `TR`/`EN` language switcher
- [x] **Phase 2 — Product Catalog & Product Detail (2.1–2.5)**
  - `2.1` Product grid, pagination, `"Out of Stock"` / `"Tükendi"` card badge, broken-image fallback, mutually-exclusive `loading` / `empty` / `error`+Retry states
  - `2.2` Product search (`q` persisted in URL)
  - `2.3` Multi-category filtering (desktop sidebar & mobile drawer)
  - `2.4` One-sided and two-sided price range filters + unified combined filtering (URL single source of truth)
  - `2.5` Product detail page (`/products/:id`), centralized currency formatting (`src/utils/currency.ts`), stock-bounded quantity selector (`1..min(10, stock)`), `"Unavailable"` vs `"Out of Stock"` distinction, double-submit protected add-to-cart flow, guest `/login` redirect, admin notice, back-button fallback, and 404 screen
- [ ] **Phase 3 — Cart, Addresses, Checkout & Orders (3.1–3.7)**
  - Cart page (quantity updates, item removal, totals, empty state), address management, checkout flow, order history, order detail, and cancellation
- [ ] **Phase 4 — Admin: Products, Categories & Stock Management (4.1–4.4)**
  - Admin product CRUD + active/inactive toggle, category CRUD, inventory adjustments, and optimistic locking (`409`) handling
- [ ] **Phase 5 — Admin: Payments, Orders, Users & Dashboard (5.1–5.5)**
  - Payment table, order status updates, user deactivation, and admin dashboard metrics

---

## Spec-Driven Development (GitHub Spec Kit)

This repository follows the **GitHub Spec Kit** workflow (`Constitution → Specify → Clarify → Plan → Tasks → Analyze → Implement`) to keep frontend features aligned with the backend REST contract:

- **Constitution:** [.specify/memory/constitution.md](.specify/memory/constitution.md) (`v1.1.0` — centralized API service layer, 4-state async UI, centralized currency formatting, form validation & double-submit protection, responsive & a11y standards, strict TypeScript + i18n + Vitest quality gate)
- **Completed Vertical-Slice Specs:**
  - **Phase 1 (`001-auth-rbac`):** [specs/001-auth-rbac/](specs/001-auth-rbac/) (`spec.md`, `plan.md`, `data-model.md`, `contracts/rest-api.md`, `tasks.md`)
  - **Phase 2 (`002-product-catalog`):** [specs/002-product-catalog/](specs/002-product-catalog/) (`spec.md`, `plan.md`, `data-model.md`, `contracts/rest-api.md`, `tasks.md`)
- **Upcoming Phases (Phase 3–5):** Each new phase will be specified under `specs/003-...` against the backend's existing completed REST endpoints before implementation.

---

## Project Structure

```text
src/
├── api/          # Axios singleton, error normalization, domain services (authApi, productApi, categoryApi, stockApi, cartApi)
├── components/   # Navbar, ProtectedRoute, AuthLayout, ProductCard, filter & pagination components
├── context/      # AuthProvider, authContextValue, useAuth
├── hooks/        # useProducts, useProductDetail
├── pages/        # Products, ProductDetail, Login, Register, Profile
├── test/         # Vitest / Testing Library test setup (setup.ts)
├── types/        # Backend-aligned TypeScript DTO interfaces (api.ts)
└── utils/        # currency.ts, validators.ts, productFilters.ts, categoryLabel.ts, categoryTheme.ts
```

---

## Local Setup & Quality Gates

### 1. Install Dependencies & Start Dev Server
```bash
npm install
npm run dev
```
- Default dev server URL: `http://localhost:5173`
- API calls default to `/api/v1` (unless `VITE_API_URL` is set) and proxy `/api` to `http://localhost:8080` via `vite.config.ts`.

### 2. Quality Gates (Lint, Build, Test)
```bash
# ESLint check
npm run lint

# Strict TypeScript compile + production bundle
npm run build

# Run all Vitest + React Testing Library tests (16 files, 148 tests)
npm test
```

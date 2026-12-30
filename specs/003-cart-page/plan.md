# Implementation Plan: Cart Page Client (`003-cart-page`)

**Branch**: `cart-page` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/003-cart-page/spec.md`

---

## Summary

Replace the `/cart` placeholder with a full-featured, responsive, accessible Cart Page backed by typed `cartApi` methods, pure cart helper utilities, a dedicated `useCartPage` hook, a lightweight `CartProvider` for the Navbar live cart counter badge (synchronized across auth hydration, `ProductDetail`, `/cart`, and logout), a reusable accessible `ConfirmDialog` (zero `window.confirm`), modular `CartItemRow` and `CartSummary` components, a customer-protected `/checkout` placeholder route, complete bilingual `tr`/`en` copy in `src/i18n.ts`, and comprehensive Vitest + Testing Library automated tests.

---

## Technical Context

**Language/Version**: TypeScript 6 (`~6.0.2`, strict mode) + React 19  
**Primary Dependencies**: React Router v7, Axios (`src/api/axiosInstance.ts`), Tailwind CSS v4, `sonner`, `i18next` / `react-i18next`  
**Storage**: Ephemeral client React state + Context (`CartProvider`); authoritative cart state persisted server-side in Backend Redis/PostgreSQL  
**Testing**: Vitest 5 (`vitest.config.ts`) + `jsdom` + `@testing-library/react` + `@testing-library/jest-dom` + `@testing-library/user-event` (`npm test`)  
**Target Platform**: Modern web browsers across mobile (`<640px`), tablet (`640px–1023px`), and desktop (`>=1024px`) viewports  
**Project Type**: Single-page React application (`src/`)  
**Performance Goals**: Single round-trip updates on `POST`/`PUT` cart mutations; per-row mutation isolation so unrelated rows stay readable without full-page re-skeletons  
**Constraints**: Zero raw `fetch`/unconfigured `axios` in components, zero `any`, zero `window.confirm`, zero ad-hoc currency formatting, zero client-side financial total calculations, strict `eslint-plugin-react-refresh` compliance (split context value / provider / hook files)  
**Scale/Scope**: 1 route page replacement (`/cart`), 1 new placeholder route (`/checkout`), 1 lightweight Context (`CartProvider`), 3 new UI components (`ConfirmDialog`, `CartItemRow`, `CartSummary`), 1 hook (`useCartPage`), 1 pure utility module (`cartHelpers`), plus updates to `cartApi.ts`, `types/api.ts`, `Navbar.tsx`, `ProductDetail.tsx`, `main.tsx`, `App.tsx`, `i18n.ts`, and Vitest suites

---

## Constitution Check

*GATE: Evaluated against E-Commerce Client (TechCart) Constitution v1.1.0 before implementation.*

| Principle | Compliance | Plan Verification |
|-----------|------------|-------------------|
| **I. Centralized API Service Layer & Backend Contract Alignment** | PASS | All calls go through `src/api/cartApi.ts` wrapping `axiosInstance.ts`. `CartItem` and `CartResponse` in `src/types/api.ts` match `contracts/rest-api.md` 1-to-1. Read-only `getCart(signal)` uses `AbortController`; mutating `addCartItem`, `updateCartItemQuantity`, `removeCartItem` do NOT use `AbortController` and rely on in-flight double-submit locking. |
| **II. Complete Asynchronous UI State Coverage** | PASS | `Cart.tsx` explicitly renders `loading` (layout-stable skeleton with `role="status"`), `empty` (localized empty state + `/products` CTA), `error` (`role="alert"` + `apiErrorMessage` + Retry button), and `success`. `CartProvider` background badge hydration handles failure with an explicit non-blocking fallback (`0`). |
| **III. Centralized Currency & Money Formatting** | PASS | Every unit price, line total, subtotal, and grand total uses `formatProductPrice` from `src/utils/currency.ts` with server-returned amounts and `currency` codes. Zero client float math or `.toFixed()`. |
| **IV. Form Validation & Double-Submit Protection** | PASS | Per-row mutations use BOTH a synchronous `useRef<Set<number>>` re-entrant guard AND React state `mutatingProductIds` to disable `-`, `+`, Remove, and Checkout while requests are in flight, always releasing locks in `finally`. `400`/`404`/`409` server errors map through `apiErrorMessage` and trigger automatic cart resync. |
| **V. Responsive Design & Foundational Accessibility (a11y)** | PASS | Mobile-first Tailwind v4 layout (stacked cards on mobile, 2-column items + sticky summary `<aside>` on `lg+`). Custom `ConfirmDialog` implements `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, `Escape` dismissal, backdrop click, keyboard focus trapping, and focus restoration. All buttons/links have localized labels, `focus-visible` rings, `aria-live="polite"` quantity announcements, and `aria-hidden="true"` decorative SVGs. |
| **VI. Strict TypeScript, Localization & Modular Frontend Architecture** | PASS | Strict TS (`noUnusedLocals`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, zero `any`). Complete `tr` and `en` parity in `src/i18n.ts`. `/cart` and `/checkout` wrapped in `ProtectedRoute allowedRoles={["CUSTOMER"]}`. Business logic isolated in `src/api/`, `src/context/`, `src/hooks/`, and `src/utils/`. |

**Gate Result**: PASS (zero violations, zero new npm dependencies).

---

## Detailed Architecture & Module Design

### 1. Types & API Layer
- **`src/types/api.ts`**: Add `CartItem` and `CartResponse` interfaces aligned 1-to-1 with `contracts/rest-api.md`.
- **`src/api/cartApi.ts`**:
  - `getCart(signal?: AbortSignal): Promise<CartResponse>` (`GET /cart`)
  - `addCartItem(payload: AddToCartRequest): Promise<CartResponse>` (`POST /cart/items` — updated from `Promise<void>`)
  - `updateCartItemQuantity(productId: number, quantity: number): Promise<CartResponse>` (`PUT /cart/items/${productId}`, `{ params: { quantity } }`)
  - `removeCartItem(productId: number): Promise<void>` (`DELETE /cart/items/${productId}`)

### 2. Pure Domain Helpers (`src/utils/cartHelpers.ts`)
- `MAX_CART_ITEM_QUANTITY = 10`
- `getCartItemIssue(item: CartItem): CartItemIssue` (`"INACTIVE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | null`)
- `getCartItemsList(cart: CartResponse | null): CartItem[]`
- `getCartBlockingIssues(items: CartItem[]): CartItem[]`
- `canDecrementItem(item: CartItem): boolean`
- `canIncrementItem(item: CartItem): boolean`
- `getDecrementTarget(item: CartItem): number` (`Math.max(1, Math.min(item.quantity - 1, item.availableQuantity))`)
- `shouldResyncAfterCartError(error: ApiError): boolean` (`BAD_REQUEST | NOT_FOUND | CONFLICT`)

### 3. Shared Cart Counter Context (3-File Split for Fast Refresh)
- **`src/context/cartContextValue.ts`**: Defines `CartContextValue` and `CartContext`.
- **`src/context/CartProvider.tsx`**:
  - Subscribes to `useAuth()`.
  - When `!authLoading && token && user?.role === "CUSTOMER"`: hydrates `itemCount` via `getCart(controller.signal)` (aborted on cleanup; explicit silent fallback to `0` on auxiliary load error so non-cart pages never break).
  - When logged out (`!token || !user`) or `user.role !== "CUSTOMER"`: resets `itemCount` to `0`.
  - Exposes `itemCount`, `syncFromCart(cart)`, `refreshCartCount()`, `resetCartCount()`.
- **`src/context/useCart.ts`**: Typed `useCart()` hook throwing clear error if invoked outside `CartProvider`.
- **`src/main.tsx`**: Wraps `<App />` inside `<CartProvider>` nested within `<AuthProvider>`.

### 4. Feature Hook (`src/hooks/useCartPage.ts`)
- Fetches `getCart(controller.signal)` on mount and when `retryAttempt` increments, calling `syncFromCart(data)` on success.
- Holds `mutatingRef = useRef<Set<number>>(new Set())` + `mutatingProductIds` state for per-row double-submit locks.
- `updateQuantity(productId: number, nextQuantity: number)`:
  - Guards re-entry via `mutatingRef`.
  - Calls `updateCartItemQuantity(productId, nextQuantity)` → applies returned `CartResponse` directly + `syncFromCart(updated)`.
  - On failure: `toast.error(apiErrorMessage(caught, t))`; if `shouldResyncAfterCartError(toApiError(caught))`, calls `resyncCart()`.
- `removeItem(productId: number, productName: string)`:
  - Guards re-entry via `mutatingRef`.
  - Calls `removeCartItem(productId)` (`204 No Content`) → calls `resyncCart()` → `toast.success(t("cartPage.itemRemoved", { name: productName }))`.
  - On failure: `toast.error(apiErrorMessage(caught, t))`; if `shouldResyncAfterCartError(toApiError(caught))`, calls `resyncCart()`.

### 5. Reusable & Page Components
- **`src/components/ConfirmDialog.tsx`**:
  - Accessible modal (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`) styled in the dark glassmorphism palette (`bg-slate-900/95 border-white/10 backdrop-blur-xl`).
  - Focuses Cancel button on open (safe default for destructive confirm), traps `Tab`/`Shift+Tab` inside the dialog, dismisses on `Escape` or backdrop click when `!isConfirming`, restores focus to previously focused element on close.
  - Disables both Cancel and Confirm while `isConfirming` is true with pending spinner text.
- **`src/components/CartItemRow.tsx`**:
  - Mobile-first stacked card → horizontal row on `sm+`.
  - Clickable thumbnail + clickable product name (`<Link to={`/products/${item.productId}`}>`), localized category badge (`translateCategoryName`), image fallback (`themeFor`), unit price (`formatProductPrice`), issue warning badge (`INACTIVE` / `OUT_OF_STOCK` / `INSUFFICIENT_STOCK`), quantity stepper (`-`, `aria-live="polite"` quantity, `+`), authoritative `lineTotal` (`formatProductPrice`), and Remove button (always enabled unless `isMutating`).
- **`src/components/CartSummary.tsx`**:
  - `<aside>` summary card with `subtotal`, `totalPrice`, item count, localized blocking-issue alert when any item has an issue, primary "Sipariş Ver" / "Proceed to Checkout" button (disabled when empty, `hasBlockingIssues`, or `isAnyMutating`), and secondary "Alışverişe Devam Et" / "Continue Shopping" link to `/products`.
- **`src/pages/Cart.tsx`**:
  - Composes `useCartPage`, `CartItemRow`, `CartSummary`, and `ConfirmDialog` across `loading`, `error`, `empty`, and `success` states.
- **`src/components/Navbar.tsx`**:
  - Reads `useCart().itemCount` and renders a clean rounded badge (`99+` cap for display if `> 99`) inside both desktop and mobile `/cart` links when `user?.role === "CUSTOMER"` and `itemCount > 0`.
  - When `itemCount > 0`, sets `aria-label={t("cartWithCount", { count: itemCount })}`; when `itemCount === 0`, omits badge so existing link text (`Sepet` / `Cart`) remains clean.
- **`src/pages/ProductDetail.tsx`**:
  - Captures returned `CartResponse` from `addCartItem(...)` and calls `syncFromCart(updatedCart)` immediately.
- **`src/App.tsx`**:
  - Replaces `/cart` `<AccountPlaceholder titleKey="cart" />` with `<Cart />`.
  - Adds `<Route path="/checkout" element={<ProtectedRoute allowedRoles={["CUSTOMER"]}><AccountPlaceholder titleKey="checkout" /></ProtectedRoute>} />`.
- **`src/i18n.ts`**:
  - Adds `checkout`, `cartWithCount`, and the full `cartPage` namespace in both `tr` and `en` with 100% key parity.

---

## Project Structure

### Documentation (this feature)

```text
specs/003-cart-page/
├── spec.md              # Client EARS specification & clarified decisions
├── plan.md              # This implementation plan
├── data-model.md        # TypeScript DTOs, issue classification & UI state model
├── contracts/
│   └── rest-api.md      # Locked REST API contract (100% parity with Backend)
└── tasks.md             # Dependency-ordered Client SWE + QA tasks
```

### Source Code (affected files)

```text
src/
├── api/
│   ├── cartApi.ts                   # MODIFIED: getCart, addCartItem -> CartResponse, updateCartItemQuantity, removeCartItem
│   └── cartApi.test.ts              # NEW: unit tests for all 4 cartApi methods
├── components/
│   ├── CartItemRow.tsx              # NEW: responsive item row, issue badges, stepper, remove trigger
│   ├── CartSummary.tsx              # NEW: authoritative totals, blocking notice, checkout CTA
│   ├── ConfirmDialog.tsx            # NEW: accessible custom confirmation modal (no window.confirm)
│   ├── ConfirmDialog.test.tsx       # NEW: a11y, focus, ESC, backdrop, confirm/cancel tests
│   ├── Navbar.tsx                   # MODIFIED: live cart count badge (desktop & mobile)
│   └── Navbar.test.tsx              # MODIFIED: CartContext wrapper + badge count/visibility tests
├── context/
│   ├── cartContextValue.ts          # NEW: CartContextValue & CartContext
│   ├── CartProvider.tsx             # NEW: auth-synced live cart counter provider
│   ├── CartProvider.test.tsx        # NEW: hydration, syncFromCart, logout reset, admin skip tests
│   └── useCart.ts                   # NEW: typed useCart consumer hook
├── hooks/
│   └── useCartPage.ts               # NEW: cart fetch (AbortController), per-row locks, resync logic
├── pages/
│   ├── Cart.tsx                     # NEW: full /cart page (loading, empty, error, success)
│   ├── Cart.test.tsx                # NEW: comprehensive E2E-style RTL page tests
│   ├── ProductDetail.tsx            # MODIFIED: sync Navbar cart badge from addCartItem response
│   └── ProductDetail.test.tsx       # MODIFIED: CartContext wrapper + verify syncFromCart on add
├── types/
│   └── api.ts                       # MODIFIED: add CartItem & CartResponse interfaces
├── utils/
│   ├── cartHelpers.ts               # NEW: pure issue classification, clamp & stepper rules
│   └── cartHelpers.test.ts          # NEW: exhaustive unit tests for pure cart rules
├── App.tsx                          # MODIFIED: wire <Cart /> on /cart and add /checkout placeholder
├── main.tsx                         # MODIFIED: wrap <App /> with <CartProvider>
└── i18n.ts                          # MODIFIED: bilingual tr/en keys for checkout, cartWithCount, cartPage.*
```

---

## Complexity Tracking

No Constitution violations or architectural exceptions. Zero new third-party dependencies.

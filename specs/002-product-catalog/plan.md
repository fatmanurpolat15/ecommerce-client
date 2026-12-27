# Implementation Plan: Product Catalog, Discovery & Product Detail (Storefront Experience)

**Branch**: `002-product-catalog` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-product-catalog/spec.md`

## Summary

Phase 2 (2.1–2.5) delivers the complete bilingual (`tr`/`en`) TechCart storefront catalog, discovery/filtering experience, and product detail conversion flow. Feature 2.5 (`ProductDetail.tsx`, `useProductDetail.ts`, `productApi.ts#getProductById`, `stockApi.ts`, `cartApi.ts`, `currency.ts`, and Vitest + RTL tests) is already shipped; the remaining Phase 2 client work migrates catalog reads onto the unified `GET /api/v1/products` endpoint through typed domain API modules (`productApi.ts#getProducts` and new `categoryApi.ts#getCategories`), persists `q` and `page` alongside `categories`, `min`, and `max` in URL query parameters (`useSearchParams`) as the single source of truth, eliminates `matchCategory()` substring interception and the `Number.MAX_SAFE_INTEGER` workaround, adds graceful URL sanitization and out-of-bounds page recovery, displays a prominent `"Tükendi"` / `"Out of Stock"` badge and `onError` image fallback on `ProductCard.tsx`, distinguishes `"Satışta Değil"` / `"Unavailable"` (`active = false`) from `"Tükendi"` / `"Out of Stock"` (`active = true && stock = 0`) on `ProductDetail.tsx`, fixes mutually-exclusive error+retry vs. empty states in `Products.tsx`, keeps `MobileFilterDrawer` open when `priceValidationError` is active, resolves the remaining `TODO(A11Y_I18N_AUDIT)` hardcoded `aria-label` strings and duplicate sidebar input IDs, and expands Vitest + RTL automated test coverage across catalog utilities, API modules, hooks, and components.

## Technical Context

**Language/Version**: TypeScript `~6.0.2` (ESM, strict mode: `strict`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly`)

**Primary Dependencies**: React `19.2.8`, React DOM `19.2.8`, Vite `8.3.0`, React Router `7.18.4`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), Axios `1.20.0`, `i18next` `26.4.2` + `react-i18next` `17.0.15` + `i18next-browser-languagedetector` `8.2.1`, `sonner` `2.0.8`

**Storage**: Browser URL query parameters (`useSearchParams`) as single source of truth for catalog discovery state (`q`, `categories`, `min`, `max`, `page`); in-memory React state for transient UI/form state; Auth token in `AuthProvider` context with `HttpOnly` refresh cookie handled by backend

**Testing**: Vitest `5.1.2` (`vitest.config.ts`) + `jsdom` `31.0.1` + `@testing-library/react` `16.3.3` + `@testing-library/jest-dom` `6.9.1` + `@testing-library/user-event` `14.6.14` (`src/test/setup.ts`), executed via `npm test`; static gates `npm run lint` (ESLint 10) and `npm run build` (`tsc -b && vite build`)

**Target Platform**: Modern desktop and mobile web browsers (responsive breakpoints: mobile 375px, tablet 768px `sm`/`md`, desktop 1280px+ `lg`/`xl`)

**Project Type**: web-application (React SPA storefront)

**Performance Goals**: Single unified `GET /api/v1/products` request per catalog filter/page transition (zero per-card stock requests thanks to `Product.availableQuantity`); automatic `AbortController` cancellation on rapid search/filter/route changes; lazy-loaded product card images (`loading="lazy"`)

**Constraints**: Zero raw `fetch`/`axios` calls outside `src/api/`; all prices formatted exclusively via `src/utils/currency.ts` (`formatProductPrice`); full `tr` and `en` i18n parity including all `aria-label` attributes; zero horizontal overflow across viewports; no new third-party runtime dependencies

**Scale/Scope**: Phase 2 storefront surface spans `Products.tsx`, `ProductDetail.tsx`, 6 catalog/filter components, 2 hooks (`useProducts`, `useProductDetail`), 4 typed domain API modules (`productApi`, `categoryApi`, `stockApi`, `cartApi`), `productFilters.ts`, `i18n.ts`, and colocated Vitest test suites

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate Requirement | Phase 2 Design Status |
|---|---|---|
| **I. Centralized API Service Layer & Backend Contract Alignment** | All calls through `src/api/axiosInstance.ts` & typed modules under `src/api/`; 1-to-1 backend types in `src/types/api.ts`; `AbortController` on GETs, never abort mutations | **PASS** — Resolves `TODO(API_SERVICES)` for catalog by moving direct `api.get` calls out of `useProducts.ts` into `productApi.ts#getProducts` and `categoryApi.ts#getCategories`. Adds `availableQuantity: number` to `Product` matching Backend `ProductResponse`. Preserves `AbortController` on catalog/category/detail GETs and non-aborted `addCartItem` mutation. |
| **II. Complete Asynchronous UI State Coverage** | Explicit `loading`, `empty`, `error`, and `success` states with retry/recovery; no silent critical failures | **PASS** — Fixes `Products.tsx` so `loading`, `error` (with Retry button), `empty` (with Clear Filters button when filtered), and `success` are mutually exclusive. Surfaces non-abort category load failure gracefully instead of swallowing with `.catch(() => undefined)`. Preserves 4-state coverage on `ProductDetail.tsx`. |
| **III. Centralized Currency & Money Formatting** | Every price uses `formatProductPrice` from `src/utils/currency.ts`; zero inline formatting | **PASS** — `ProductCard`, `ProductDetail`, `ActiveFilterBadges`, and `ProductStatusMessage` (including new max-only price formatting) exclusively call `formatProductPrice`. |
| **IV. Form Validation & Double-Submit Protection** | Pure client validation, localized `role="alert"` errors, `apiErrorMessage` mapping, in-flight lock on mutations | **PASS** — Price range form validates non-negative bounds and `min <= max` via pure helper, renders `role="alert"`, keeps `MobileFilterDrawer` open on error; `ProductDetail` preserves `submittingRef` + `isSubmitting` lock on Add-to-Cart. |
| **V. Responsive Design & Foundational Accessibility** | Mobile-first Tailwind v4, zero overflow, semantic HTML, keyboard/Escape support, localized `aria-label`s, `aria-hidden` on decorative SVGs, unique form IDs | **PASS** — Resolves `TODO(A11Y_I18N_AUDIT)` in `ActiveFilterBadges.tsx`, `MobileFilterDrawer.tsx`, and `Pagination.tsx`; adds `aria-hidden="true"` to decorative SVGs; adds `idPrefix` to `CategorySidebar` so desktop and mobile drawer forms never duplicate DOM element IDs. |
| **VI. Strict TypeScript, Localization & Modular Architecture** | Strict TS zero `any`, `tr`/`en` parity in `src/i18n.ts`, URL `useSearchParams` as single source of truth | **PASS** — `q`, `categories`, `min`, `max`, and `page` are all derived from `useSearchParams` via pure utilities in `src/utils/productFilters.ts`. Every new badge/message/aria-label key is added to both `tr` and `en` in `src/i18n.ts`. |

**Post-Design Re-Check**: All six principles PASS with zero violations or exceptions required.

## Project Structure

### Documentation (this feature)

```text
specs/002-product-catalog/
├── spec.md                  # Approved Phase 2 storefront specification
├── plan.md                  # This file (/speckit-plan output)
├── data-model.md            # TypeScript DTOs, URL query schema, UI state models
├── contracts/
│   └── rest-api.md          # Complete Phase 2 REST API contract (100% Backend-aligned)
└── tasks.md                 # Step 4 output (/speckit-tasks - not created here)
```

### Source Code (repository root)

```text
src/
├── api/
│   ├── axiosInstance.ts           # Existing Axios singleton + auth refresh queue + toApiError
│   ├── apiErrorMessage.ts         # Existing localized error message mapper
│   ├── productApi.ts              # Target: add getProducts(params, signal) alongside getProductById
│   ├── productApi.test.ts         # Target: unit tests for unified query serialization & getProductById
│   ├── categoryApi.ts             # Target: new getCategories(signal) domain module
│   ├── stockApi.ts                # Existing getStockByProductId with 404 zero-stock fallback
│   ├── stockApi.test.ts           # Existing (verified)
│   └── cartApi.ts                 # Existing addCartItem (verified)
├── types/
│   └── api.ts                     # Target: add availableQuantity: number to Product; add PriceRange, ProductQueryParams
├── utils/
│   ├── currency.ts                # Existing formatProductPrice & DEFAULT_CURRENCY
│   ├── currency.test.ts           # Existing (verified)
│   ├── categoryLabel.ts           # Existing tr/en category translation helper
│   ├── categoryTheme.ts           # Existing category gradient/accent theme helper
│   ├── productFilters.ts          # Target: URL parsers/sanitizers (q, page, categories, min, max), remove matchCategory & MAX_SAFE_INTEGER
│   └── productFilters.test.ts     # Target: unit tests for parsing, sanitization, min/max-only, unified query building
├── hooks/
│   ├── useProducts.ts             # Target: URL-synced q & page, unified productApi/categoryApi, retry(), return boolean from price submit, out-of-bounds page recovery
│   └── useProductDetail.ts        # Existing parallel product + stock fetch with AbortController
├── components/
│   ├── ProductCard.tsx            # Target: "Tükendi"/"Out of Stock" badge when availableQuantity <= 0 + onError image fallback
│   ├── ProductCard.test.tsx       # Existing + tests for Out of Stock badge & broken image fallback
│   ├── CategorySidebar.tsx        # Target: unique idPrefix prop, optional categoriesError fallback state, noValidate price form
│   ├── ActiveFilterBadges.tsx     # Target: optional search badge, min-only/max-only/two-sided price badges, localized aria-labels, aria-hidden SVGs
│   ├── ProductStatusMessage.tsx   # Target: unified search/category/price summary (min-only, max-only, two-sided); remove error duplication
│   ├── MobileFilterDrawer.tsx     # Target: localized close aria-label, aria-hidden SVG
│   └── Pagination.tsx             # Target: localized nav aria-label
├── pages/
│   ├── Products.tsx               # Target: mutually-exclusive loading/error+retry/empty+reset/success states; keep MobileFilterDrawer open on priceValidationError
│   ├── Products.test.tsx          # Target: component tests for unified filtering, URL restoration, error+retry, mobile drawer validation, out-of-stock cards
│   ├── ProductDetail.tsx          # Target: distinguish active=false ("Satışta Değil"/"Unavailable") vs active=true && stock=0 ("Tükendi"/"Out of Stock")
│   └── ProductDetail.test.tsx     # Existing + test for inactive "Unavailable" vs active zero-stock "Out of Stock"
└── i18n.ts                        # Target: add tr/en parity keys for unavailable, max-only price ranges, retry, clear filters, search badge, localized aria-labels
```

**Structure Decision**: Retain the single-project Vite + React `src/` layout mandated by Client Constitution (`src/api/`, `src/types/`, `src/utils/`, `src/hooks/`, `src/components/`, `src/pages/`), colocating Vitest suites (`*.test.ts` / `*.test.tsx`) next to the modules they test.

## Architectural Design

### 1. Unified Catalog API Layer (`src/api/productApi.ts` & `src/api/categoryApi.ts`)

Eliminate direct `api.get(...)` calls inside `src/hooks/useProducts.ts` (resolving `TODO(API_SERVICES)` for catalog):
- **`src/api/productApi.ts`**:
  - `getProducts(params: ProductQueryParams, signal?: AbortSignal): Promise<Page<Product>>`: calls `GET /products` passing a `URLSearchParams` built from `{ q, categoryIds, minPrice, maxPrice, page, size }`. Repeated `categoryIds` params (`categoryIds=1&categoryIds=2`) bind cleanly to Spring `List<Long> categoryIds`. Only defined, valid bounds are appended (`minPrice` omitted when `null`, `maxPrice` omitted when `null` — permanently removing `Number.MAX_SAFE_INTEGER`).
  - `getProductById(id: number, signal?: AbortSignal): Promise<Product>` (preserved unchanged; now returns `availableQuantity`).
- **`src/api/categoryApi.ts`**:
  - `getCategories(signal?: AbortSignal): Promise<Category[]>`: calls `GET /categories` with `signal` and normalizes array/page payload via `extractItems`.

### 2. URL Query Parameters as Single Source of Truth (`src/utils/productFilters.ts` & `src/hooks/useProducts.ts`)

Per Decisions Q5, Q7, and Q8, all catalog discovery state is persisted in and derived from React Router's `useSearchParams()`:

| URL Param | Canonical Format | Internal / API Mapping | Malformed Input Sanitization (Q8) |
|---|---|---|---|
| `q` | Non-empty trimmed string (omitted when blank) | Sent as `q` query param to `GET /products` | Whitespace-only treated as absent (`""`) |
| `categories` | Comma-separated positive integer IDs (`categories=1,2`; legacy `category` / `categoryId` also readable) | Sent as repeated `categoryIds` params | Non-numeric, `<= 0`, and duplicate IDs filtered out |
| `min` | Non-negative decimal string (`min=5000`) | Sent as `minPrice` | Negative, `NaN`, or `Infinity` dropped; if both `min` & `max` are present and `min > max`, **both invalid bounds are dropped** so no invalid request is sent and no nonsensical badge renders |
| `max` | Non-negative decimal string (`max=15000`) | Sent as `maxPrice` | Same as `min` above |
| `page` | **1-based** positive integer (`?page=2`; omitted on page 1) | Mapped to Spring 0-based API `page = urlPage - 1` (page 1 -> API `page=0`) | Missing, non-numeric, float, or `< 1` sanitized to page 1 (API index `0`). **Out-of-bounds recovery**: if API returns `empty === true && totalElements > 0 && page >= totalPages`, hook auto-corrects URL `page` to `totalPages` (the last valid page, using `{ replace: true }`) |

**Key Behavioral Fixes in `useProducts.ts`**:
1. **Remove `matchCategory()` completely**: Keyword search never intercepts or rewrites user search text into category filters; `q`, `categories`, `min`, and `max` compose simultaneously in every transition.
2. **Preserve sibling filters on every action**:
   - `handleSubmit`: trims `query`, sets/deletes `q`, deletes `page` (resets to page 1), **preserves** `categories`, `min`, `max`.
   - `handleToggleCategory`: toggles ID in `categories`, deletes `page`, **preserves** `q`, `min`, `max`.
   - `handleClearCategories`: deletes `categories`/`category`/`categoryId`, deletes `page`, **preserves** `q`, `min`, `max`.
   - `handleApplyPriceFilter`: validates `min`/`max` (returns `boolean`: `false` on validation failure, `true` on success). On success, updates `min`/`max`, deletes `page`, **preserves** `q` and `categories`.
   - `handleClearPriceFilter`: deletes `min`/`max`, deletes `page`, **preserves** `q` and `categories`.
   - `handleClearSearch`: deletes `q`, clears `query` input, deletes `page`, **preserves** `categories`, `min`, `max`.
   - `handleClearAllFilters`: resets `searchParams` to `{}` and clears input state.
   - `handlePageChange(nextZeroBasedPage)`: sets `page = String(nextZeroBasedPage + 1)` when `nextZeroBasedPage > 0`, or deletes `page` when `0`, preserving `q`, `categories`, `min`, `max`.
3. **Sync controlled inputs (`query`, `minPrice`, `maxPrice`) from URL changes** (e.g., browser Back/Forward navigation from `ProductDetail` or direct URL edits) cleanly so the search box and price inputs always match the URL.
4. **Expose `retry()` and `categoriesError`**: `retry()` increments a reload counter to re-trigger the catalog fetch after an error; `categoriesError` captures non-abort category load failures so the sidebar displays a non-blocking localized note rather than failing silently.

### 3. Product Card Out-of-Stock Badge & Image Fallback (`src/components/ProductCard.tsx`)

Per Decision Q6 and FR-003/FR-004:
- **Zero-Stock Badge**: When `product.availableQuantity <= 0`, render a prominent localized badge (`t("productDetail.outOfStock")` → `"Tükendi"` / `"Out of Stock"`) in the top-right corner of the card media container (matching the dark glassmorphism rose pill style from `ProductDetail.tsx`, e.g., `border-rose-500/40 bg-rose-950/85 text-rose-200`), keeping the card fully navigable to `/products/:id`.
- **Broken Image Fallback**: Track `failedImageUrl` in local state (matching `ProductDetail.tsx`'s `failedImageKey` pattern) and pass `onError={() => setFailedImageUrl(product.imageUrl)}` on `<img>`; if `product.imageUrl` is empty or fails to load, render the category-themed gradient + shimmer + uppercase initial placeholder.

### 4. Product Detail Inactive vs. Out-of-Stock Distinction (`src/pages/ProductDetail.tsx`)

Per Decision Q6 and FR-024:
- Derive two explicit states instead of collapsing both into `isOutOfStock`:
  - `const isUnavailable = Boolean(product && !product.active);`
  - `const isOutOfStock = Boolean(product && product.active && availableQuantity <= 0);`
  - `const isPurchaseDisabled = !product || isUnavailable || isOutOfStock;`
- **When `isUnavailable` (`active = false`)**:
  - Stock status pill renders `t("productDetail.unavailable")` (`"Satışta Değil"` / `"Unavailable"`) in a distinct muted/slate-amber or rose-neutral unavailable pill.
  - Quantity selector (`-`, `+`) and Add-to-Cart button are disabled; disabled button label renders `t("productDetail.unavailable")` (`"Satışta Değil"` / `"Unavailable"`).
- **When `isOutOfStock` (`active = true && availableQuantity <= 0`)**:
  - Stock status pill and disabled Add-to-Cart button render `t("productDetail.outOfStock")` (`"Tükendi"` / `"Out of Stock"`), preserving existing Feature 2.5 behavior.
- **When `product.active && availableQuantity > 0`**:
  - Preserves existing In Stock / Low Stock (`<= 5`), quantity stepper `[1, min(10, availableQuantity)]`, guest redirect with `{ state: { from: "/products/:id" } }`, `ADMIN` disabled state + note, and `submittingRef` double-submit lock.

### 5. Mutually-Exclusive Async States, Mobile Drawer Fix & a11y/i18n Hygiene

1. **`Products.tsx` Async State Branches**:
   - `loading` -> skeleton grid (with `role="status"` and localized `sr-only` loading text).
   - `error` -> dedicated `role="alert"` error card with localized error message (`apiErrorMessage(error, t)`) and a working `"Tekrar Dene"` / `"Retry"` button (`onClick={retry}`). Never renders empty-results card concurrently!
   - `products.length === 0` -> localized `"Ürün bulunamadı."` / `"No products found."` empty state, plus a `"Filtreleri Temizle"` / `"Clear Filters"` button whenever `hasActiveFilters` is true.
   - `products.length > 0` -> responsive product card grid (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-3`) + `Pagination`.
2. **Mobile Drawer Price Validation Fix (`Products.tsx`)**:
   ```tsx
   onApplyPriceFilter={(e) => {
     const applied = handleApplyPriceFilter(e);
     if (applied) {
       setMobileFiltersOpen(false);
     }
   }}
   ```
   When `priceValidationError` is triggered (`min > max` or negative/invalid input), `handleApplyPriceFilter` returns `false` and `MobileFilterDrawer` stays open so the shopper can read the `role="alert"` message and fix the input.
3. **Price Filter Single-Sided Display (`ActiveFilterBadges.tsx`, `ProductStatusMessage.tsx`, `i18n.ts`)**:
   - Support all 3 valid `PriceRange` shapes cleanly without `Number.MAX_SAFE_INTEGER`:
     - Both `min !== null && max !== null`: `"{{min}} - {{max}}"`
     - Min-only (`min !== null && max === null`): `"{{min}} ve üzeri"` / `"{{min}} and above"`
     - Max-only (`min === null && max !== null`): `"{{max}} ve altı"` / `"Up to {{max}}"`
   - Display a removable search badge in `ActiveFilterBadges` when `searchTerm` (`q`) is active, and include `q` in the mobile filter count badge (or clearly show it in active filter badges).
4. **Accessibility & i18n Audit (`TODO(A11Y_I18N_AUDIT)`)**:
   - `ActiveFilterBadges.tsx`: replace hardcoded `` `Remove ${category.name}` `` and `"Remove price filter"` with `t("productsPage.removeCategoryFilter", { category })`, `t("productsPage.removePriceFilter")`, `t("productsPage.removeSearchFilter")`; add `aria-hidden="true"` on X SVGs.
   - `MobileFilterDrawer.tsx`: replace hardcoded `"Close filters"` with `t("productsPage.closeFiltersAria")` (passed as prop `closeLabel` or `t`); add `aria-hidden="true"` on X SVG.
   - `Pagination.tsx`: replace hardcoded `"Pagination Navigation"` with `t("productsPage.paginationAria")`.
   - `CategorySidebar.tsx`: accept `idPrefix` (`"desktop"` / `"mobile"`) so `#desktop-minPrice` / `#mobile-minPrice` are always unique in DOM; add `noValidate` to the price `<form>` so custom localized validation always controls errors consistently across browsers.
   - `Products.tsx`: add `aria-hidden="true"` to mobile filter trigger SVG.

## Complexity Tracking

> No Constitution Check violations exist. This section is intentionally empty.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | — | — |

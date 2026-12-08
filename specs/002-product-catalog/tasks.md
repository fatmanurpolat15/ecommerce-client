# Tasks: Product Catalog, Discovery & Product Detail (Storefront Experience)

**Input**: Design documents from `/specs/002-product-catalog/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/rest-api.md](./contracts/rest-api.md)

**Tests**: Included — required by Client Constitution Automated Testing Policy (`npm test` via Vitest + React Testing Library) and Feature 002 specification.

**Organization**: Tasks are grouped by user story in priority order (P1 → P2) to enable independent implementation and testing of each increment. Status checkboxes (`[x]` vs `[ ]`) are audited against the actual current codebase.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`[US1]`–`[US5]`; omitted for Setup, Foundational, and Polish phases)
- Exact file paths are included in every task description

## Path Conventions

- Single Vite + React + TypeScript SPA at repository root: `src/` with colocated `*.test.ts` / `*.test.tsx` suites

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verify storefront runtime, routing, HTTP transport, and Vitest test harness configuration

- [x] T001 Verify React 19, Vite 8, Tailwind CSS v4, Axios, i18next, Sonner, and Vitest + React Testing Library project setup in `package.json`, `vite.config.ts`, `vitest.config.ts`, and `src/test/setup.ts`
- [x] T002 [P] Verify public storefront routes (`/products` and `/products/:id`) rendered inside the shared `Navbar` shell in `src/App.tsx`
- [x] T003 [P] Verify centralized Axios HTTP singleton (`withCredentials: true`, JWT bearer injection, `401` refresh queue, `toApiError`) and localized `apiErrorMessage` mapper in `src/api/axiosInstance.ts` and `src/api/apiErrorMessage.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Backend-aligned TypeScript DTOs, centralized currency/category utilities, typed catalog/category API modules, pure URL sanitization/filter helpers, and bilingual `tr`/`en` localization keys that MUST be complete before catalog UI user stories are finalized

**⚠️ CRITICAL**: Remaining unchecked foundational tasks (`T008`–`T012`) block the unified catalog API integration, URL state persistence, out-of-stock/unavailable badges, and a11y/i18n updates in Phases 3–7.

- [x] T004 [P] Verify centralized locale-aware currency formatter (`formatProductPrice`, `DEFAULT_CURRENCY = "TRY"`) and unit tests in `src/utils/currency.ts` and `src/utils/currency.test.ts`
- [x] T005 [P] Verify bilingual category translation helper (`translateCategoryName`) and category visual theme helper (`themeFor`) in `src/utils/categoryLabel.ts` and `src/utils/categoryTheme.ts`
- [x] T006 [P] Verify existing Backend-aligned interfaces (`Page.content`, `Page.totalPages`, `Page.totalElements`, `Page.number`, `Page.size`, `Page.first`, `Page.last`, `Page.empty`; `StockResponse.id`, `StockResponse.productId`, `StockResponse.availableQuantity`, `StockResponse.reservedQuantity`; `AddToCartRequest.productId`, `AddToCartRequest.quantity` per `data-model.md`) in `src/types/api.ts`
- [x] T007 [P] Verify existing typed domain API modules `getProductById`, `getStockByProductId` (including `404` zero-stock fallback and unit tests), and `addCartItem` in `src/api/productApi.ts`, `src/api/stockApi.ts`, `src/api/stockApi.test.ts`, and `src/api/cartApi.ts`
- [x] T008 Update `src/types/api.ts` to add `availableQuantity: number` to `Product` (`Product.id`, `Product.name`, `Product.description`, `Product.price`, `Product.currency`, `Product.imageUrl`, `Product.categoryName`, `Product.active`, `Product.availableQuantity`), allow `Category.description: string | null` (`Category.id`, `Category.name`, `Category.description`), and export `PriceRange` (`PriceRange.min`, `PriceRange.max`) and `ProductQueryParams` (`ProductQueryParams.q`, `ProductQueryParams.categoryIds`, `ProductQueryParams.minPrice`, `ProductQueryParams.maxPrice`, `ProductQueryParams.page`, `ProductQueryParams.size`) per `data-model.md`
- [x] T009 [P] Create typed `getCategories(signal?: AbortSignal)` domain API module calling `GET /categories` and normalizing array/page payloads via `extractItems` in `src/api/categoryApi.ts`
- [x] T010 [P] Add typed `getProducts(params: ProductQueryParams, signal?: AbortSignal)` calling unified `GET /products` with `URLSearchParams` (repeated `categoryIds`, optional trimmed `q`, optional `minPrice`/`maxPrice`, 0-based `page`, `size`) in `src/api/productApi.ts`
- [x] T011 Refactor `src/utils/productFilters.ts` to remove `matchCategory()` and `Number.MAX_SAFE_INTEGER`, add pure URL parsers/sanitizers for `q`, `categories` (deduplicated positive integer IDs plus legacy `category`/`categoryId`), `min`/`max` (`PriceRange` dropping negative, non-finite, or `min > max`), and 1-based `page` (normalizing invalid or `< 1` to page `1` / API `0`), and add a pure price-form validation helper per `data-model.md`
- [x] T012 [P] Add all new Phase 2 bilingual `tr` and `en` keys (`productDetail.unavailable` = `"Satışta Değil"` / `"Unavailable"`, max-only price range keys, search badge/status keys, retry and clear-filters button labels, category load error fallback, and localized `aria-label` strings for pagination, filter removal, and mobile drawer close) with 100% key/placeholder parity in `src/i18n.ts`

**Checkpoint**: Foundation ready — typed catalog/category APIs, sanitized URL filter utilities, updated `Product` type, and `tr`/`en` resources are ready for all user stories.

---

## Phase 3: User Story 1 - Browsing the Product Catalog & Navigating Pages (Priority: P1) 🎯 MVP

**Goal**: Display a responsive public catalog grid with layout-stable loading skeletons, localized product cards showing `"Tükendi"` / `"Out of Stock"` badges for zero-stock active items and broken-image fallbacks, URL-synced pagination (`?page=2`), and strictly mutually-exclusive `loading` / `error`+Retry / `empty`+Clear / `success` states.

**Independent Test**: Open `/products` unauthenticated across mobile/tablet/desktop viewports in `tr` and `en`; verify skeleton cards, product cards (including zero-stock badge and `onError` image fallback), total product count badge, URL-synced pagination and out-of-bounds page recovery, empty state, and error recovery state with working Retry button (never showing empty state concurrently with error).

### Tests for User Story 1

> **NOTE: Write failing tests FIRST before completing the remaining US1 implementation tasks**

- [x] T013 [P] [US1] Verify existing `ProductCard` tests (semantic link to `/products/:id` with `fromProducts` state, localized category/price, `null` image fallback, `tr`/`en` initial uppercasing) in `src/components/ProductCard.test.tsx`
- [x] T014 [P] [US1] Extend `src/components/ProductCard.test.tsx` (updating fixtures with `availableQuantity`) to verify prominent `"Tükendi"` / `"Out of Stock"` badge when `availableQuantity === 0`, absence of badge when `availableQuantity > 0`, and `onError` broken-image fallback to the category-themed placeholder
- [x] T015 [P] [US1] Create unit tests for `getProducts` query serialization (omitting null `minPrice`/`maxPrice`, repeated `categoryIds`, trimmed `q`, 0-based `page`, `size`, `AbortSignal` forwarding) and `getProductById` in `src/api/productApi.test.ts`
- [x] T016 [P] [US1] Create component tests in `src/pages/Products.test.tsx` covering loading skeleton (`role="status"`), responsive card grid with out-of-stock badge rendering, URL-synced pagination (`?page=2`, Previous/Next disabled states, hidden when `totalPages <= 1`, out-of-bounds page auto-recovery), mutually-exclusive error alert with Retry button (confirming empty state is NOT rendered on error), and empty state with Clear Filters button

### Implementation for User Story 1

- [x] T017 [P] [US1] Verify responsive grid layout (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-3`), total product count badge, and `Pagination` visibility (`totalPages <= 1`) / disabled boundary logic in `src/pages/Products.tsx` and `src/components/Pagination.tsx`
- [x] T018 [P] [US1] Update `src/components/ProductCard.tsx` to render a prominent localized `"Tükendi"` / `"Out of Stock"` badge (`t("productDetail.outOfStock")`) when `product.availableQuantity <= 0` and handle broken `<img>` loads via `onError` fallback state to the category-themed placeholder
- [x] T019 [P] [US1] Update `src/components/Pagination.tsx` to replace hardcoded `aria-label="Pagination Navigation"` with `t("productsPage.paginationAria")` (`TODO(A11Y_I18N_AUDIT)`)
- [x] T020 [US1] Refactor `src/hooks/useProducts.ts` to call `productApi.ts#getProducts` and `categoryApi.ts#getCategories` (removing all direct `api.get` calls per `TODO(API_SERVICES)`), derive 0-based `page` from URL 1-based `page` param (updating URL via `handlePageChange`), auto-recover out-of-bounds pages (`{ replace: true }`), expose `retry()` and non-blocking `categoriesError`, and format errors via `apiErrorMessage`
- [x] T021 [US1] Update `src/pages/Products.tsx` to render strictly mutually-exclusive `loading` (with `role="status"` & `sr-only` text), `error` (`role="alert"` card + working Retry button), `empty` (with Clear Filters action when `hasActiveFilters`), and `success` (product grid + URL-synced `Pagination`) branches
- [x] T022 [US1] Update `src/components/ProductStatusMessage.tsx` to remove duplicate `error` alert rendering now handled exclusively by the error state branch in `src/pages/Products.tsx`

**Checkpoint**: User Story 1 (MVP) is independently functional and tested — catalog listing, stock-out card badges, broken-image fallback, URL pagination, and mutually-exclusive async states work cleanly.

---

## Phase 4: User Story 2 - Viewing Product Details, Stock Status & Adding to Cart (Priority: P1)

**Goal**: Provide a complete public product detail page with real-time stock visibility that distinctly renders `"Satışta Değil"` / `"Unavailable"` for inactive (`active = false`) products vs. `"Tükendi"` / `"Out of Stock"` for active zero-stock products, bounded quantity selection, double-submit protected customer Add-to-Cart, guest login redirect, and `ADMIN` restriction.

**Independent Test**: Navigate to `/products/:id` from a catalog card and by direct URL across Guest, Customer, and Administrator personas, covering active in-stock, low-stock (`<= 5`), active zero-stock, inactive (`active = false`), invalid/404, and 500 error+Retry scenarios in both `tr` and `en`.

### Tests for User Story 2

- [x] T023 [P] [US2] Verify existing `ProductDetail` Vitest + RTL suite covering public route, loading skeleton + `AbortController`, invalid/404 Not Found view, 500 error + Retry, broken-image fallback, quantity stepper `[1, min(10, stock)]`, customer Add-to-Cart + double-click lock, error toasts, guest `/login` redirect with `state.from`, `ADMIN` disabled controls + note, Back navigation, and a11y/`tr`/`en` parity in `src/pages/ProductDetail.test.tsx`
- [x] T024 [P] [US2] Update `src/pages/ProductDetail.test.tsx` (updating `SAMPLE_PRODUCT` with `availableQuantity`) to assert distinct `"Satışta Değil"` / `"Unavailable"` badge and disabled button copy when `product.active === false` versus `"Tükendi"` / `"Out of Stock"` when `product.active === true && availableQuantity === 0` in both `tr` and `en`

### Implementation for User Story 2

- [x] T025 [P] [US2] Verify `useProductDetail` hook (strict positive-integer ID parsing, parallel `getProductById` + `getStockByProductId` with `AbortController`, `404` vs general error separation, `retry`) in `src/hooks/useProductDetail.ts`
- [x] T026 [US2] Verify `ProductDetail` loading skeleton, Not Found view, error + Retry card, Back navigation with `/products` fallback, full description fallback, and broken-image `onError` recovery in `src/pages/ProductDetail.tsx`
- [x] T027 [US2] Verify `ProductDetail` quantity stepper (`1..min(10, stock)`), customer `addCartItem` submission with `submittingRef` + `isSubmitting` double-submit lock, localized toasts, guest info toast + `/login` redirect with `state: { from }`, and `ADMIN` disabled controls + explanatory note in `src/pages/ProductDetail.tsx`
- [x] T028 [US2] Verify `ProductDetail` accessibility semantics (`role="group"`, `role="status"` live readout, `aria-hidden="true"` on decorative SVGs) in `src/pages/ProductDetail.tsx`
- [x] T029 [US2] Update `src/pages/ProductDetail.tsx` to split `isUnavailable = Boolean(product && !product.active)` from `isOutOfStock = Boolean(product && product.active && availableQuantity <= 0)`, rendering `t("productDetail.unavailable")` (`"Satışta Değil"` / `"Unavailable"`) for inactive products and `t("productDetail.outOfStock")` (`"Tükendi"` / `"Out of Stock"`) for active zero-stock products while disabling purchase controls for both

**Checkpoint**: User Stories 1 AND 2 are independently functional and verified — catalog browsing, product detail, distinct unavailable vs. out-of-stock UX, and customer add-to-cart are complete.

---

## Phase 5: User Story 3 - Searching Products by Keyword (Priority: P2)

**Goal**: Persist trimmed keyword search (`q`) in URL query parameters alongside active category and price filters without intercepting category names (`matchCategory` removed), cancelling superseded GET requests via `AbortController` and showing a removable active search badge.

**Independent Test**: Submit keyword searches alone and combined with categories/price bounds, verify `?q=...` URL persistence, page reset to 1, `AbortController` cancellation on rapid re-submission, removable search badge, empty-results reset, and Back-button state restoration from `/products/:id`.

### Tests for User Story 3

- [x] T030 [P] [US3] Create unit tests in `src/utils/productFilters.test.ts` verifying URL `q` parsing/trimming, blank `q` omission, and absence of category-alias search interception (`matchCategory` removed)
- [x] T031 [P] [US3] Add component tests in `src/pages/Products.test.tsx` verifying keyword search submission updates URL `?q=...`, preserves active `categories` and `min`/`max`, resets `page` to 1, aborts superseded in-flight GET calls, renders a removable search badge, and restores `q` on URL/Back navigation

### Implementation for User Story 3

- [x] T032 [US3] Update `src/hooks/useProducts.ts` to derive `searchTerm` from URL `q` param, sync controlled `query` input on URL/Back navigation, persist trimmed `q` in `handleSubmit` (resetting `page` while preserving `categories`, `min`, `max`), and expose `handleClearSearch` (clearing only `q`)
- [x] T033 [US3] Update `src/components/ActiveFilterBadges.tsx` and `src/pages/Products.tsx` to display a removable active search keyword badge (`q`) with localized `aria-label` (`t("productsPage.removeSearchFilter")`) and wire `onClearSearch`
- [x] T034 [US3] Update `src/components/ProductStatusMessage.tsx` to include active search keyword (`q`) in the unified localized status summary alongside categories and price range

**Checkpoint**: User Story 3 is independently functional — URL-persisted keyword search composes seamlessly with sibling filters.

---

## Phase 6: User Story 4 - Filtering by Multiple Categories (Desktop Sidebar & Mobile Drawer) (Priority: P2)

**Goal**: Support multi-category filtering across desktop sticky sidebar and mobile slide-over drawer while preserving active search keyword (`q`) and price bounds, surfacing non-blocking category fetch errors, ensuring unique desktop/mobile DOM IDs, and localizing all `aria-label`s.

**Independent Test**: Toggle single and multiple categories in desktop sidebar and mobile drawer (with `q` and price active), verify URL `?categories=...` updates preserving sibling filters, local category filter (`> 5` items), individual badge removal, Clear Categories, Escape/backdrop drawer close, active count badge, unique DOM IDs, and non-blocking `categoriesError` fallback.

### Tests for User Story 4

- [x] T035 [P] [US4] Add unit tests in `src/utils/productFilters.test.ts` verifying comma-separated `categories` parsing, legacy `category`/`categoryId` fallback, deduplication, and filtering out non-numeric or `<= 0` IDs
- [x] T036 [P] [US4] Add component tests in `src/pages/Products.test.tsx` covering desktop multi-category toggles preserving `q` and price bounds, local category search (`> 5` categories), individual badge removal, Clear Categories preserving unrelated filters, mobile drawer open/Escape/backdrop dismissal, active filter count badge, and non-blocking `categoriesError` fallback notice

### Implementation for User Story 4

- [x] T037 [P] [US4] Verify existing desktop sticky sidebar checklist, local category search input (`categories.length > 5`), and mobile slide-over drawer body scroll lock + backdrop/`Escape` dismissal in `src/components/CategorySidebar.tsx` and `src/components/MobileFilterDrawer.tsx`
- [x] T038 [US4] Update `src/hooks/useProducts.ts` so `handleToggleCategory` and `handleClearCategories` preserve `q`, `min`, and `max` (resetting only `page` to 1) instead of wiping search state
- [x] T039 [P] [US4] Update `src/components/CategorySidebar.tsx` to accept an `idPrefix` prop (`"desktop"` / `"mobile"`) for unique DOM input/label IDs and display a non-blocking localized fallback notice when `categoriesError` is set
- [x] T040 [P] [US4] Update `src/components/MobileFilterDrawer.tsx`, `src/components/ActiveFilterBadges.tsx`, and `src/pages/Products.tsx` to replace hardcoded `"Close filters"` and `` `Remove ${category.name}` `` `aria-label`s with `tr`/`en` i18n keys (`TODO(A11Y_I18N_AUDIT)`) and add `aria-hidden="true"` to decorative SVGs

**Checkpoint**: User Story 4 is independently functional — multi-category filtering works identically across desktop and mobile with full a11y/i18n hygiene.

---

## Phase 7: User Story 5 - Filtering by Price Range & Restoring Shared Catalog Views (Priority: P2)

**Goal**: Support two-sided, min-only, and max-only price filtering simultaneously with `q` and `categories`, render all price badges/summaries via `formatProductPrice` (zero `Number.MAX_SAFE_INTEGER`), sanitize malformed direct URLs gracefully, and keep `MobileFilterDrawer` open whenever price validation fails.

**Independent Test**: Apply valid two-sided, min-only, and max-only price bounds alongside `q` and `categories`; submit negative and `min > max` inputs in both desktop sidebar and mobile drawer (verifying API call is blocked, inline `role="alert"` renders, and mobile drawer stays open); open malformed URLs (e.g. `?min=5000&max=1000&categories=abc,-1&page=-2`) and verify graceful sanitization.

### Tests for User Story 5

- [x] T041 [P] [US5] Add unit tests in `src/utils/productFilters.test.ts` covering two-sided, min-only (`max: null`), and max-only (`min: null`) URL parsing, malformed URL sanitization (negative prices, `NaN`, `Infinity`, `min > max` dropped cleanly), and pure price-form validation helper
- [x] T042 [P] [US5] Add component tests in `src/pages/Products.test.tsx` verifying two-sided, min-only, and max-only price filtering combined with `q` and `categories`, `formatProductPrice` badge/status text without `MAX_SAFE_INTEGER`, inline `role="alert"` validation on negative or `min > max` inputs blocking API calls, `MobileFilterDrawer` staying open on price validation error and closing on valid apply, independent price clear preserving `q`/`categories`, and graceful sanitization of malformed direct URLs

### Implementation for User Story 5

- [x] T043 [US5] Update `src/hooks/useProducts.ts` so `handleApplyPriceFilter` delegates to the pure validation helper in `src/utils/productFilters.ts`, returns `boolean` (`false` on validation failure, `true` on valid apply/clear), preserves `q` and `categories` while resetting `page`, and updates `handleClearPriceFilter` to preserve `q` and `categories`
- [x] T044 [US5] Update `src/pages/Products.tsx` to keep `MobileFilterDrawer` open when `handleApplyPriceFilter(e)` returns `false` (closing only when `true`), pass distinct `idPrefix="desktop"` / `idPrefix="mobile"` props to `CategorySidebar`, and wire `searchTerm`, `onClearSearch`, and `categoriesError`
- [x] T045 [P] [US5] Add `noValidate` to the price range `<form>` and bind `aria-invalid` / `aria-describedby` to the inline `role="alert"` error message in `src/components/CategorySidebar.tsx`
- [x] T046 [P] [US5] Update `src/components/ActiveFilterBadges.tsx` to format two-sided, min-only, and max-only `PriceRange` badges exclusively via `formatProductPrice` (removing `Number.MAX_SAFE_INTEGER`) and localize `"Remove price filter"` `aria-label` (`TODO(A11Y_I18N_AUDIT)`)
- [x] T047 [P] [US5] Update `src/components/ProductStatusMessage.tsx` to format two-sided, min-only, and max-only `PriceRange` status summaries cleanly via `formatProductPrice` without `Number.MAX_SAFE_INTEGER`

**Checkpoint**: All five storefront user stories (US1–US5) are independently functional and verified.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Bilingual parity tests, constitutional hygiene audit, mandatory lint/build/test quality gates, and cross-viewport manual verification

- [x] T048 [P] Add an automated i18n parity test asserting 100% key and `{{placeholder}}` parity between `tr` and `en` for `productsPage` (alongside existing `productDetail` parity test) in `src/pages/Products.test.tsx`
- [x] T049 [P] Audit `src/pages/Products.tsx`, `src/pages/ProductDetail.tsx`, `src/hooks/useProducts.ts`, and `src/components/` to verify zero direct `api.get` calls outside `src/api/`, zero inline currency formatting outside `src/utils/currency.ts`, zero `Number.MAX_SAFE_INTEGER` or `matchCategory` remnants, zero duplicate DOM IDs, and zero hardcoded English `aria-label` strings
- [x] T050 Run all mandatory client quality gates (`npm run lint`, `npm run build`, and `npm test`) at repository root and confirm zero errors, zero warnings on strict TypeScript/ESLint, and 100% passing Vitest suites
- [ ] T051 Perform manual responsive and accessibility verification across mobile (375px), tablet (768px), and desktop (1280px+) in both `tr` and `en` locales covering combined `q` + `categories` + `min`/`max` + `page` URL round-trips, Back navigation from `ProductDetail`, zero-stock vs. unavailable states, mobile drawer validation persistence, and keyboard-only navigation *(pending manual live-browser verification)*

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Complete (`T001`–`T003` all `[x]`).
- **Foundational (Phase 2)**: Remaining tasks `T008`–`T012` BLOCK remaining implementation work in Phases 3–7 (`T008` must precede `T009`, `T010`, `T011`, and component updates referencing `availableQuantity` / `PriceRange` / `ProductQueryParams`).
- **User Stories (Phases 3–7)**:
  - **US1 (P1 - MVP)** depends on `T008`–`T012`.
  - **US2 (P1)** remaining tasks (`T024`, `T029`) depend on `T008` and `T012` (most of US2 is already shipped: `T023`, `T025`–`T028`).
  - **US3 (P2)**, **US4 (P2)**, and **US5 (P2)** depend on Foundational (`T008`–`T012`) and US1's unified `useProducts` hook (`T020`).
- **Polish (Phase 8)**: Depends on all User Stories (Phases 3–7) completing.

### User Story Dependencies

- **US1 (P1)**: Independent after Foundational (`T008`–`T012`).
- **US2 (P1)**: Independent after Foundational (`T008`, `T012`).
- **US3 (P2)**: Builds on URL-synced `useProducts.ts` (`T020`) and `ActiveFilterBadges.tsx` / `ProductStatusMessage.tsx`.
- **US4 (P2)**: Builds on `useProducts.ts` (`T020`), `CategorySidebar.tsx`, `MobileFilterDrawer.tsx`, and `ActiveFilterBadges.tsx`.
- **US5 (P2)**: Completes price range validation, mobile drawer persistence, and combined `q` + `categories` + `min`/`max` + `page` behavior.

### Within Each User Story

- Write/extend Vitest + RTL tests first (`productApi.test.ts`, `productFilters.test.ts`, `ProductCard.test.tsx`, `ProductDetail.test.tsx`, `Products.test.tsx`), verify they fail before implementation.
- Update pure utils & API modules → hooks (`useProducts.ts`) → leaf components (`ProductCard`, `CategorySidebar`, `ActiveFilterBadges`, `ProductStatusMessage`, `MobileFilterDrawer`, `Pagination`) → page composition (`Products.tsx`, `ProductDetail.tsx`).
- Verify `npm test`, `npm run lint`, and `npm run build` at each checkpoint.

### Parallel Opportunities

- **Foundational**: After `T008` (`src/types/api.ts`), tasks `T009` (`categoryApi.ts`), `T010` (`productApi.ts`), `T011` (`productFilters.ts`), and `T012` (`i18n.ts`) touch distinct files and can run in parallel.
- **US1**: `T014` (`ProductCard.test.tsx`), `T015` (`productApi.test.ts`), and `T016` (`Products.test.tsx`) can run in parallel; `T018` (`ProductCard.tsx`) and `T019` (`Pagination.tsx`) can run in parallel.
- **US2**: `T024` + `T029` are fully independent of `Products.tsx` work once `T008` and `T012` are complete.
- **US4 & US5 leaf components**: `CategorySidebar.tsx`, `MobileFilterDrawer.tsx`, `ActiveFilterBadges.tsx`, and `ProductStatusMessage.tsx` can be updated in parallel once prop contracts are settled.

---

## Parallel Example: Foundational Phase (After T008)

```bash
# Once T008 (src/types/api.ts) is done, launch remaining foundational tasks in parallel:
Task: "T009 Create getCategories in src/api/categoryApi.ts"
Task: "T010 Add unified getProducts in src/api/productApi.ts"
Task: "T011 Refactor URL parsers/sanitizers & remove matchCategory/MAX_SAFE_INTEGER in src/utils/productFilters.ts"
Task: "T012 Add tr/en Phase 2 keys & aria-labels in src/i18n.ts"
```

---

## Implementation Strategy

### MVP First (Phase 2 Foundational + US1 & US2)

1. Complete remaining Foundational tasks (`T008`–`T012`).
2. Complete US1 (`T014`–`T016`, `T018`–`T022`) and US2 (`T024`, `T029`).
3. **STOP and VALIDATE**: Run `npm test && npm run lint && npm run build` to confirm catalog listing, zero-stock card badges, URL pagination, mutually-exclusive error+Retry state, and distinct unavailable vs. out-of-stock detail UX pass cleanly.

### Incremental Delivery

1. Deliver US3 (URL-synced Keyword Search: `T030`–`T034`) → test independently.
2. Deliver US4 (Multi-Category Sidebar & Mobile Drawer + a11y/i18n: `T035`–`T036`, `T038`–`T040`) → test independently.
3. Deliver US5 (Price Range, Malformed URL Sanitization & Mobile Drawer Validation: `T041`–`T047`) → test independently.
4. Complete Polish & Cross-Cutting (`T048`–`T051`) → final `npm run lint`, `npm run build`, `npm test`, and responsive manual verification.

---

## Summary Count

| Phase / Scope | Total Tasks | Completed `[x]` | Remaining `[ ]` |
|---|---:|---:|---:|
| Phase 1: Setup | 3 | 3 | 0 |
| Phase 2: Foundational | 9 | 9 | 0 |
| Phase 3: US1 — Catalog Listing & Pagination (P1) | 10 | 10 | 0 |
| Phase 4: US2 — Product Detail, Stock & Add-to-Cart (P1) | 7 | 7 | 0 |
| Phase 5: US3 — Keyword Product Search (P2) | 5 | 5 | 0 |
| Phase 6: US4 — Multi-Category Filtering (P2) | 6 | 6 | 0 |
| Phase 7: US5 — Price Range & Shared Catalog Views (P2) | 7 | 7 | 0 |
| Phase 8: Polish & Cross-Cutting | 4 | 3 | 1 |
| **Client Total** | **51** | **50** | **1** |

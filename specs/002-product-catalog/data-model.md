# Data Model: Product Catalog, Discovery & Product Detail (Storefront Experience)

**Feature**: `002-product-catalog` | **Date**: 2026-12-07 | **Contract Source**: [contracts/rest-api.md](./contracts/rest-api.md)

---

## 1. Backend-Aligned TypeScript Interfaces (`src/types/api.ts`)

### 1.1 `Page<T>`

Matches Spring Data `org.springframework.data.domain.Page<T>` JSON serialization:

```ts
export interface Page<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  number: number; // 0-based page index returned by backend
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}
```

### 1.2 `Product`

1-to-1 match with Backend `ProductResponse` (including Phase 2 `availableQuantity` addition):

```ts
export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  imageUrl: string | null;
  categoryName: string;
  active: boolean;
  availableQuantity: number;
}
```

> **Type Note**: Backend serializes `BigDecimal price` as a JSON number with exact two-decimal scale; the client NEVER performs binding financial arithmetic on `price` and formats it exclusively via `formatProductPrice(product.price, product.currency, language)`. `availableQuantity` is a non-negative integer (`0` when no inventory record exists) used to render the `"Tükendi"` / `"Out of Stock"` badge on `ProductCard`.

### 1.3 `Category`

1-to-1 match with Backend `CategoryResponse`:

```ts
export interface Category {
  id: number;
  name: string;
  description: string | null;
}
```

### 1.4 `StockResponse`

1-to-1 match with Backend `StockResponse`:

```ts
export interface StockResponse {
  id: number | null;
  productId: number;
  availableQuantity: number;
  reservedQuantity: number;
}
```

### 1.5 `AddToCartRequest`

1-to-1 match with Backend `AddToCartRequest`:

```ts
export interface AddToCartRequest {
  productId: number;
  quantity: number; // integer 1..10
}
```

### 1.6 `PriceRange` & `ProductQueryParams`

Client-side typed representations for unified catalog filtering (eliminating `Number.MAX_SAFE_INTEGER`):

```ts
export interface PriceRange {
  min: number | null;
  max: number | null;
}

export interface ProductQueryParams {
  q?: string;
  categoryIds?: number[];
  minPrice?: number;
  maxPrice?: number;
  page: number; // 0-based Spring page index
  size: number; // default PAGE_SIZE = 12 (backend allows 1..50)
}
```

**Invariants for `PriceRange`**:
- Returned as `null` when both `min === null` and `max === null`.
- Whenever non-null, at least one of `min` or `max` is a finite number `>= 0`.
- Whenever both `min !== null` and `max !== null`, `min <= max` is guaranteed by both form validation and URL sanitization.

---

## 2. URL Query Parameter Schema (`/products`)

Managed via React Router `useSearchParams` as the single source of truth (`src/utils/productFilters.ts` + `src/hooks/useProducts.ts`):

| Parameter | Type / Format | Example | Default when Omitted | Sanitization Rule |
|---|---|---|---|---|
| `q` | Non-empty trimmed string | `?q=MacBook` | `""` (no keyword filter) | `.trim()`; omitted if blank |
| `categories` | Comma-separated positive ints | `?categories=1,2` | `[]` | Also reads legacy `category` / `categoryId`; drops non-numeric, `<= 0`, duplicates |
| `min` | Non-negative finite number | `?min=5000` | `null` | Drops negative / `NaN` / `Infinity`; if `min > max`, drops invalid range |
| `max` | Non-negative finite number | `?max=15000` | `null` | Drops negative / `NaN` / `Infinity`; if `min > max`, drops invalid range |
| `page` | 1-based positive integer | `?page=2` | `1` (API `page=0`) | Non-numeric, float, or `< 1` -> page `1` (`0`); out-of-bounds `page >= totalPages` when `totalElements > 0` -> clamped to last valid page (`totalPages`) |

**Example Full Unified URL**:
```text
/products?q=pro&categories=1,3&min=5000&max=70000&page=2
```
Maps directly to Backend request:
```text
GET /api/v1/products?q=pro&categoryIds=1&categoryIds=3&minPrice=5000&maxPrice=70000&page=1&size=12
```

---

## 3. Derived UI State Models

### 3.1 Catalog Page (`Products.tsx` + `useProducts.ts`)

Mutually exclusive render states (Constitution Principle II):
1. `loading`: `loading === true` -> skeleton grid (`role="status"`).
2. `error`: `!loading && error !== null` -> error banner (`role="alert"`) + Retry button (empty state NOT rendered).
3. `empty`: `!loading && error === null && products.length === 0` -> localized empty state + Clear Filters button when `hasActiveFilters`.
4. `success`: `!loading && error === null && products.length > 0` -> responsive card grid + `Pagination` (hidden when `totalPages <= 1`).

Auxiliary state:
- `searching`: inline `role="status"` feedback while refetching after filter/search/page change.
- `categoriesError`: non-blocking fallback notice in `CategorySidebar` if `GET /categories` fails.
- `priceValidationError`: inline `role="alert"` message in `CategorySidebar`; keeps `MobileFilterDrawer` open while non-null.

### 3.2 Product Detail Availability State (`ProductDetail.tsx`)

| Condition | Derived State | Badge & Disabled Button Copy (`tr` / `en`) | Controls (`-`, `+`, Add to Cart) |
|---|---|---|---|
| `!product.active` | `UNAVAILABLE` | `"Satışta Değil"` / `"Unavailable"` | Disabled |
| `product.active && availableQuantity <= 0` | `OUT_OF_STOCK` | `"Tükendi"` / `"Out of Stock"` | Disabled |
| `product.active && 1 <= availableQuantity <= 5` | `LOW_STOCK` | `"Stokta (N adet)"` / `"In Stock (N available)"` (amber) | Enabled for Guest & Customer (bounded `1..min(10, N)`); Disabled for `ADMIN` |
| `product.active && availableQuantity > 5` | `IN_STOCK` | `"Stokta (N adet)"` / `"In Stock (N available)"` (emerald) | Enabled for Guest & Customer (bounded `1..min(10, N)`); Disabled for `ADMIN` |

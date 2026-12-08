# REST API Contract: Product Catalog, Discovery & Product Detail (Phase 2)

**Feature**: `002-product-catalog` | **Base URL**: `VITE_API_URL ?? "/api/v1"` (Vite dev proxy `/api` → `http://localhost:8080`) | **Date**: 2026-12-07

**Alignment**: This contract is 100% synchronized with `ecommerce/specs/002-product-catalog/contracts/rest-api.md`. All calls MUST pass through `src/api/axiosInstance.ts` and typed domain modules under `src/api/`.

---

## 1. Common Envelopes

### 1.1 `Page<T>`

```json
{
  "content": [],
  "totalPages": 3,
  "totalElements": 26,
  "number": 0,
  "size": 12,
  "first": true,
  "last": false,
  "empty": false
}
```

### 1.2 `ApiErrorResponse` (Backend `ErrorResponse`)

Returned by the backend for all `4xx` / `5xx` responses (zero PII, zero stack traces):

```json
{
  "status": 400,
  "message": "Minimum price cannot be greater than maximum price",
  "timestamp": "2026-12-07T18:50:57.123456"
}
```

### 1.3 `Product` (Backend `ProductResponse`)

```json
{
  "id": 1,
  "name": "MacBook Pro 14",
  "description": "M3 Pro, 18GB RAM, 512GB SSD",
  "price": 59999.99,
  "currency": "TRY",
  "imageUrl": null,
  "categoryName": "Bilgisayar",
  "active": true,
  "availableQuantity": 10
}
```

---

## 2. Endpoints Consumed by the Storefront

### 2.1 `GET /api/v1/categories` (`src/api/categoryApi.ts#getCategories`)

- **Auth**: Public
- **Abort Support**: `AbortSignal` required from caller hook
- **Response `200 OK`**: `Category[]`

```json
[
  {
    "id": 1,
    "name": "Bilgisayar",
    "description": "Desktop ve Laptop"
  }
]
```

- **Errors**: `500 Internal Server Error` or network failure → surfaced as non-blocking sidebar fallback (`categoriesError`), keeping catalog browsing usable.

---

### 2.2 `GET /api/v1/products` (`src/api/productApi.ts#getProducts`)

- **Auth**: Public
- **Abort Support**: `AbortSignal` required from `useProducts` (cancels superseded searches/filters/pagination)
- **Behavior**:
  - Single unified endpoint combining optional `q`, `categoryIds`, `minPrice`, and `maxPrice` simultaneously.
  - Backend excludes `deleted = true` AND `active = false` products, retains active products with `availableQuantity = 0`, and orders newest-first (`id DESC`).

**Query Parameters Sent by Client**:

| Parameter | Type | Sent When | Backend Constraint |
|---|---|---|---|
| `q` | `string` | Trimmed search keyword is non-empty | Case-insensitive substring on `name` (backend also accepts `keyword` alias) |
| `categoryIds` | repeated `number` | `selectedCategoryIds.length > 0` (`categoryIds=1&categoryIds=2`) | Positive IDs; union (OR) match |
| `minPrice` | `number` | `priceRange?.min !== null` | `>= 0`; inclusive lower bound |
| `maxPrice` | `number` | `priceRange?.max !== null` | `>= 0`, `minPrice <= maxPrice`; inclusive upper bound |
| `page` | `number` | Always (`0`-based: `urlPage - 1`) | `>= 0` |
| `size` | `number` | Always (`PAGE_SIZE = 12`) | `1 <= size <= 50` |

- **Response `200 OK`**: `Page<Product>` (each item includes `availableQuantity` driving `ProductCard` `"Tükendi"` / `"Out of Stock"` badge)
- **Errors**:
  - `400 Bad Request`: invalid bounds/params (prevented proactively by client URL sanitization & form validation; if received, rendered in dedicated error state with Retry).
  - `500 Internal Server Error` / network failure: mapped via `apiErrorMessage` to localized error state with Retry (empty state suppressed).

> **Legacy Endpoints (Not Called by Updated Client)**: Backend retains `GET /api/v1/products/search`, `GET /api/v1/products/price`, and `GET /api/v1/products/category/{categoryId}` for backward compatibility; the updated storefront calls `GET /api/v1/products` exclusively.

---

### 2.3 `GET /api/v1/products/{id}` (`src/api/productApi.ts#getProductById`)

- **Auth**: Public
- **Abort Support**: `AbortSignal` required from `useProductDetail`
- **Behavior**: Returns non-deleted products including `active = false` (rendered as `"Satışta Değil"` / `"Unavailable"` on `ProductDetail.tsx`).
- **Response `200 OK`**: `Product`
- **Errors**:
  - `400 Bad Request` (non-numeric `{id}` — blocked client-side before request for invalid URL params, mapped to Not Found view)
  - `404 Not Found` → renders dedicated `"Product not found"` view with link to `/products`
  - `500 Internal Server Error` / network error → renders error card with `"Retry"` button

---

### 2.4 `GET /api/v1/stocks/{productId}` (`src/api/stockApi.ts#getStockByProductId`)

- **Auth**: Public
- **Abort Support**: `AbortSignal` required from `useProductDetail`
- **Response `200 OK`**: `StockResponse`

```json
{
  "id": 1,
  "productId": 1,
  "availableQuantity": 10,
  "reservedQuantity": 0
}
```

- **Fallback Rule**: Backend returns `200 OK` `{ id: null, productId, availableQuantity: 0, reservedQuantity: 0 }` when an existing non-deleted product has no inventory row. Client `stockApi.ts` additionally preserves a defensive `404` → zero-stock fallback (while rethrowing abort errors and non-404 errors).
- **Errors**: `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

---

### 2.5 `POST /api/v1/cart/items` (`src/api/cartApi.ts#addCartItem`)

- **Auth**: Bearer JWT + `CUSTOMER` role required (`401` anonymous, `403` `ADMIN`)
- **Abort Support**: **NEVER aborted** via `AbortController` (Constitution Principle I); protected by `submittingRef` + `isSubmitting` button lock (Constitution Principle IV).
- **Request Body**: `AddToCartRequest`

```json
{
  "productId": 1,
  "quantity": 2
}
```

- **Response `200 OK`**: empty body (`void`) → triggers `toast.success(t("productDetail.addedToCart", { name }))`.
- **Errors**:
  - `400 Bad Request` (validation failure, cumulative `> 10` quantity limit, insufficient stock / out of stock) → `toast.error(apiErrorMessage(error, t))`
  - `401 Unauthorized` → handled by Axios refresh interceptor / session expiry event (unauthenticated guests are redirected to `/login` with `state: { from: "/products/:id" }` before any request is sent)
  - `403 Forbidden` (`ADMIN`) → `toast.error(t("errorForbidden"))` (UI also proactively disables controls for `ADMIN` with localized note)
  - `404 Not Found` (deleted or inactive product) → `toast.error(apiErrorMessage(error, t))`
  - `500 Internal Server Error` / network failure → `toast.error(apiErrorMessage(error, t))`

---

### 2.6 Other Phase 2 Backend Endpoints (Reference Only — Not Invoked Directly in Phase 2 Storefront UI)

| Endpoint | Role | Purpose |
|---|---|---|
| `PUT /api/v1/stocks/{productId}` | `ADMIN` | Adjusts `inventory.availableQuantity` (`{ quantity >= 0 }`) and evicts both `"stocks"` and `"products"` caches |
| `GET /api/v1/cart` | `CUSTOMER` | Returns `CartResponse { items, totalPrice }` (consumed in Phase 3 Cart page) |
| `PUT /api/v1/cart/items/{productId}?quantity={n}` | `CUSTOMER` | Updates item quantity `1..10` (consumed in Phase 3 Cart page) |

---

## 3. Client Error Mapping (`src/api/axiosInstance.ts` & `src/api/apiErrorMessage.ts`)

| HTTP Status / Failure | `ApiErrorCode` | `apiErrorMessage(error, t)` Resolution |
|---|---|---|
| Network / Timeout | `NETWORK_ERROR` | `t("errorNetwork")` |
| `400 Bad Request` | `BAD_REQUEST` | Backend `ErrorResponse.message` (fallback `t("errorGeneric")`) |
| `401 Unauthorized` | `UNAUTHORIZED` | Handled by Axios refresh queue; if unrecoverable, emits `auth:session-expired` |
| `403 Forbidden` | `FORBIDDEN` | `t("errorForbidden")` |
| `404 Not Found` | `NOT_FOUND` | Handled as Not Found view on `ProductDetail`, zero-stock fallback in `stockApi`, or `apiErrorMessage` toast on cart mutation |
| `5xx` | `SERVER_ERROR` | `t("errorServer")` |

---

## 4. Current Code vs. Target Contract Delta Matrix (For `/speckit-tasks` & `/speckit-analyze`)

| Area | Current Implementation | Target Phase 2 Contract | Action Needed |
|---|---|---|---|
| Catalog API calls | Direct `api.get("/products" | "/products/search" | "/products/price")` and `api.get("/categories")` inside `useProducts.ts` | Typed `productApi.ts#getProducts` (calling unified `GET /products`) and `categoryApi.ts#getCategories` | Add `getProducts` to `productApi.ts`, create `categoryApi.ts`, update `useProducts.ts` |
| Filter composition | Search wipes category/price; category/price wipes search; `matchCategory()` intercepts keywords; `Number.MAX_SAFE_INTEGER` sent for min-only | Unified `q`, `categories`, `min`, `max`, `page` combined in URL & sent together to `GET /products`; optional `minPrice`/`maxPrice` | Refactor `productFilters.ts` and `useProducts.ts` |
| URL persistence & sanitization | Only `categories`, `min`, `max` in URL; `page` & `q` local state; malformed `min > max` URL not sanitized | `q` and 1-based `page` persisted in URL; malformed URL params sanitized; out-of-bounds `page` auto-recovered | Refactor `productFilters.ts` and `useProducts.ts` |
| `Product` type & `ProductCard` | No `availableQuantity`; no card out-of-stock badge; no `onError` image fallback on card | `availableQuantity: number` on `Product`; `"Tükendi"` / `"Out of Stock"` badge when `availableQuantity <= 0`; `onError` fallback on `ProductCard` | Update `src/types/api.ts` and `ProductCard.tsx` |
| `ProductDetail` inactive state | Both `!product.active` and `availableQuantity <= 0` display `"Tükendi"` / `"Out of Stock"` | `!product.active` displays `"Satışta Değil"` / `"Unavailable"`; `active && availableQuantity <= 0` displays `"Tükendi"` / `"Out of Stock"` | Update `ProductDetail.tsx` and `i18n.ts` |
| `Products.tsx` error & mobile drawer | Error banner renders alongside `"No products found"` without Retry; mobile drawer closes even when `priceValidationError` is set | Mutually-exclusive `loading` / `error`+Retry / `empty`+Clear / `success`; mobile drawer stays open on validation error | Update `Products.tsx`, `ProductStatusMessage.tsx`, `useProducts.ts` |
| a11y & i18n parity | Hardcoded English `aria-label`s in `ActiveFilterBadges`, `MobileFilterDrawer`, `Pagination`; duplicate `#sidebar-minPrice` IDs across desktop/mobile | 100% localized `tr`/`en` `aria-label`s, `aria-hidden="true"` on decorative SVGs, unique `idPrefix` on `CategorySidebar` | Update components and `src/i18n.ts` |

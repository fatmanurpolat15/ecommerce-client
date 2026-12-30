# Data Model: Cart Page Client (`003-cart-page`)

**Feature Branch**: `cart-page`  
**Date**: 2026-12-27  
**Contract Alignment**: Matches `contracts/rest-api.md` strictly (1-to-1 with Backend `CartItemResponse` and `CartResponse`).

---

## 1. Backend-Aligned TypeScript DTO Interfaces (`src/types/api.ts`)

### `CartItem` (maps to Backend `CartItemResponse`)

| Field | TypeScript Type | Nullable | Constraints & Semantics |
|-------|----------------|----------|-------------------------|
| `CartItem.productId` | `number` | No | Positive integer (`>= 1`); unique identifier and link target `/products/${productId}` |
| `CartItem.name` | `string` | No | Authoritative live product title |
| `CartItem.price` | `number` | No | Authoritative unit price from server (scale 2); formatted via `formatProductPrice` |
| `CartItem.quantity` | `number` | No | Integer in `1..10`; current quantity in cart |
| `CartItem.lineTotal` | `number` | No | Authoritative server-calculated `price * quantity`; NEVER recomputed in client JS |
| `CartItem.imageUrl` | `string \| null` | Yes | Live product image URL or `null` (triggers category-theme fallback) |
| `CartItem.categoryName` | `string` | No | Live category name passed through `translateCategoryName` and `themeFor` |
| `CartItem.currency` | `string` | No | ISO 4217 code (fallback `DEFAULT_CURRENCY = "TRY"` via `formatProductPrice`) |
| `CartItem.availableQuantity` | `number` | No | Non-negative integer (`>= 0`); live available inventory count |
| `CartItem.active` | `boolean` | No | Live product active flag (`false` triggers Unavailable badge & disables quantity controls) |

### `CartResponse` (maps to Backend `CartResponse`)

| Field | TypeScript Type | Nullable | Constraints & Semantics |
|-------|----------------|----------|-------------------------|
| `CartResponse.items` | `Record<string, CartItem>` | No | Map keyed by stringified `productId`; empty object `{}` when cart is empty |
| `CartResponse.subtotal` | `number` | No | Authoritative server subtotal (`0` when empty) |
| `CartResponse.totalPrice` | `number` | No | Authoritative server grand total (`0` when empty; equals `subtotal` in `003-cart-page`) |
| `CartResponse.currency` | `string` | No | ISO 4217 currency code (`"TRY"` default) |
| `CartResponse.totalItemCount` | `number` | No | Non-negative integer (`>= 0`); sum of item quantities driving Navbar cart badge |

### `AddToCartRequest` (existing in `src/types/api.ts`)

| Field | TypeScript Type | Nullable | Constraints & Semantics |
|-------|----------------|----------|-------------------------|
| `AddToCartRequest.productId` | `number` | No | Positive integer (`>= 1`) |
| `AddToCartRequest.quantity` | `number` | No | Integer in `1..10` |

---

## 2. Client UI State & Derived Models

### `CartItemIssue` (`src/utils/cartHelpers.ts`)

```ts
export type CartItemIssue = "INACTIVE" | "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | null;
```

Priority evaluation order (first match wins):

| Priority | Condition | `CartItemIssue` | Badge Key (`i18n`) | `-` Button | `+` Button | Remove Button | Blocks Checkout? |
|----------|-----------|-----------------|--------------------|------------|------------|---------------|------------------|
| 1 | `!item.active` | `"INACTIVE"` | `cartPage.issueUnavailable` | Disabled | Disabled | **Enabled** | Yes |
| 2 | `item.availableQuantity <= 0` | `"OUT_OF_STOCK"` | `cartPage.issueOutOfStock` | Disabled | Disabled | **Enabled** | Yes |
| 3 | `item.quantity > item.availableQuantity` | `"INSUFFICIENT_STOCK"` | `cartPage.issueInsufficientStock` (`{ count }`) | **Enabled** (clamps to `min(quantity - 1, availableQuantity)`) | Disabled | **Enabled** | Yes |
| 4 | Active & `1 <= quantity <= availableQuantity` | `null` | None | Disabled if `quantity <= 1`, else Enabled | Disabled if `quantity >= min(10, availableQuantity)`, else Enabled | **Enabled** | No |

### `CartContextValue` (`src/context/cartContextValue.ts`)

| Field | TypeScript Type | Constraints & Semantics |
|-------|----------------|-------------------------|
| `CartContextValue.itemCount` | `number` | Non-negative integer (`>= 0`); `0` when empty, guest, admin, or logged out |
| `CartContextValue.syncFromCart` | `(cart: CartResponse) => void` | Updates `itemCount` directly from `cart.totalItemCount` |
| `CartContextValue.refreshCartCount` | `() => Promise<void>` | Re-fetches `GET /cart` for active `CUSTOMER` and updates `itemCount` |
| `CartContextValue.resetCartCount` | `() => void` | Immediately resets `itemCount` to `0` |

### `CartPageState` (`src/hooks/useCartPage.ts`)

| Field | TypeScript Type | Semantics |
|-------|----------------|-----------|
| `CartPageState.cart` | `CartResponse \| null` | Latest server-authoritative cart payload |
| `CartPageState.loading` | `boolean` | Initial / retry load indicator (`true` renders skeleton) |
| `CartPageState.error` | `ApiError \| null` | Normalized fetch error (`non-null` when `cart === null` renders error + Retry card) |
| `CartPageState.mutatingProductIds` | `ReadonlySet<number>` | Per-product in-flight mutation set mirrored by a synchronous `useRef<Set<number>>` double-submit lock |
| `CartPageState.pendingRemovalItem` | `CartItem \| null` | Item currently targeted by the custom `ConfirmDialog` (`null` when dialog closed) |

---

## 3. State Transitions

1. **Mount `/cart`**: `loading = true` → `GET /api/v1/cart` (with `AbortController`) → `success` (`cart` populated, `syncFromCart(cart)`) OR `empty` (`Object.keys(cart.items).length === 0`) OR `error` (`error = toApiError(caught)`).
2. **Increment / Decrement (`productId`)**: Guard `mutatingRef.has(productId)` → add `productId` to lock & state → `PUT /api/v1/cart/items/{productId}?quantity={target}` (no `AbortController`) → on `200`: set `cart` + `syncFromCart(updated)`; on `400`/`404`/`409`: toast `apiErrorMessage` + `GET /api/v1/cart` resync; on other error: toast `apiErrorMessage` → `finally`: release `productId` lock.
3. **Remove (`productId`)**: Click Remove → open `ConfirmDialog` (`pendingRemovalItem = item`) → Cancel/ESC/backdrop closes dialog with zero API calls; Confirm → guard `mutatingRef.has(productId)` → `DELETE /api/v1/cart/items/{productId}` (`204 No Content`, no `AbortController`) → `GET /api/v1/cart` resync + `syncFromCart` + success toast; on error: toast + resync if `400`/`404`/`409` → `finally`: release lock and close dialog.
4. **Auth Transition**: `CUSTOMER` login / hydration → `CartProvider` fetches `GET /api/v1/cart` (with `AbortController`) and sets `itemCount = cart.totalItemCount`; logout / `ADMIN` / guest → `itemCount = 0`.

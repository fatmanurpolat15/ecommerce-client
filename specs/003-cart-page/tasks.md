# Tasks: Cart Page Client (`003-cart-page`)

**Input**: Design documents from `/specs/003-cart-page/`  
**Prerequisites**: `spec.md`, `plan.md`, `data-model.md`, `contracts/rest-api.md`  
**Constraint**: Preserve Client Constitution v1.1.0 (strict TypeScript, zero `any`, zero `window.confirm`, centralized `formatProductPrice`, bilingual `tr`/`en` parity, Vitest tests).

---

## Phase 1: Foundational Types, API Service, Helpers & Localization (Client SWE)

**Purpose**: Establish backend-aligned DTO types, typed `cartApi` module, pure cart rule helpers, and bilingual `i18n` copy required by all user stories.

- [x] T001 [P] Add `CartItem` (`CartItem.productId`, `CartItem.name`, `CartItem.price`, `CartItem.quantity`, `CartItem.lineTotal`, `CartItem.imageUrl`, `CartItem.categoryName`, `CartItem.currency`, `CartItem.availableQuantity`, `CartItem.active`) and `CartResponse` (`CartResponse.items`, `CartResponse.subtotal`, `CartResponse.totalPrice`, `CartResponse.currency`, `CartResponse.totalItemCount`) interfaces matching `data-model.md` and `contracts/rest-api.md` in `src/types/api.ts` (preserving `AddToCartRequest.productId` and `AddToCartRequest.quantity`) (`FR-006`, `FR-007`)
- [x] T002 [P] Create pure cart domain helpers in `src/utils/cartHelpers.ts` implementing `MAX_CART_ITEM_QUANTITY = 10`, `CartItemIssue` (`INACTIVE`, `OUT_OF_STOCK`, `INSUFFICIENT_STOCK`, `null`) per `data-model.md`, `getCartItemIssue`, `getCartItemsList`, `getCartBlockingIssues`, `canDecrementItem`, `canIncrementItem`, `getDecrementTarget`, and `shouldResyncAfterCartError` (`FR-008`, `FR-010`, `FR-014`, `FR-015`)
- [x] T003 [P] Add complete bilingual `tr` and `en` keys (`checkout`, `cartWithCount`, and `cartPage.*` covering page titles, loading, empty state, error/retry, item controls, issue badges, summary, checkout disabled explanation, confirmation dialog labels, and toasts) with 100% key parity in `src/i18n.ts` (`FR-018`)
- [x] T004 Expand `src/api/cartApi.ts` with `getCart(signal?: AbortSignal): Promise<CartResponse>`, updated `addCartItem(payload: AddToCartRequest): Promise<CartResponse>`, `updateCartItemQuantity(productId: number, quantity: number): Promise<CartResponse>`, and `removeCartItem(productId: number): Promise<void>` using `src/api/axiosInstance.ts` (passing `signal` ONLY on read-only `getCart`, never on mutations) (`FR-002`, `FR-009`, `FR-010`, `FR-013`)

**Checkpoint**: Types, API client, pure helpers, and bilingual i18n keys compile cleanly under strict TypeScript.

---

## Phase 2: Shared Cart Counter Context & Navbar Integration — User Story 5 (Priority: P2, Foundational for Cart & ProductDetail Sync) (Client SWE)

**Goal**: Provide live `CartProvider` (`CartContextValue.itemCount`) hydrated for `CUSTOMER` sessions, synchronized from `ProductDetail` and `/cart`, reset on logout/admin/guest, and displayed in desktop & mobile `Navbar`.

**Independent Test**: `CartProvider.test.tsx`, `Navbar.test.tsx`, and `ProductDetail.test.tsx` confirm hydration, badge display on `itemCount > 0`, hiding on `itemCount === 0` / `ADMIN` / guest, immediate update on `addCartItem`, and reset on logout.

- [x] T005 [P] [US5] Create `src/context/cartContextValue.ts` defining `CartContextValue` (`CartContextValue.itemCount`, `CartContextValue.syncFromCart`, `CartContextValue.refreshCartCount`, `CartContextValue.resetCartCount`) per `data-model.md` and `src/context/useCart.ts` (`FR-017`)
- [x] T006 [US5] Implement `CartProvider` in `src/context/CartProvider.tsx` hydrating `CartContextValue.itemCount` via `getCart(signal)` when authenticated as `CUSTOMER` (with explicit non-blocking fallback on error), resetting to `0` on logout/guest/admin, and mount `<CartProvider>` inside `<AuthProvider>` in `src/main.tsx` (`FR-017`)
- [x] T007 [P] [US5] Update `src/components/Navbar.tsx` to display the live cart counter badge on both desktop and mobile `/cart` links when `user?.role === "CUSTOMER"` and `itemCount > 0`, using localized `cartWithCount` `aria-label` when non-zero and omitting the badge when `0` (`FR-017`, `FR-018`)
- [x] T008 [P] [US5] Update `src/pages/ProductDetail.tsx` to pass the `CartResponse` returned by `addCartItem` into `useCart().syncFromCart` so the Navbar badge updates immediately after adding a product (`FR-017`)

**Checkpoint**: Live Navbar cart counter works end-to-end across login, Product Detail add-to-cart, and logout.

---

## Phase 3: Accessible Confirmation Dialog & Cart Page Hook — User Stories 1, 2, 3, 4 (Priority: P1) 🎯 MVP (Client SWE)

**Goal**: Build the reusable accessible confirmation modal (`ConfirmDialog`) and the `useCartPage` stateful hook managing `CartPageState`, per-row double-submit locks, single-round-trip updates, delete + resync, and `400`/`404`/`409` error resync.

**Independent Test**: `ConfirmDialog.test.tsx` verifies a11y attributes, keyboard focus management, ESC/backdrop/Cancel dismissal, and confirm locking; `Cart.test.tsx` verifies all `useCartPage` flows.

- [x] T009 [P] [US3] Create accessible reusable `ConfirmDialog` in `src/components/ConfirmDialog.tsx` with `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, Cancel/Confirm buttons, `Escape` & backdrop dismissal (blocked while `isConfirming`), focus-on-open (Cancel button), focus trap (`Tab`/`Shift+Tab`), and focus restoration on close (`FR-012`, `FR-018`)
- [x] T010 [US1] [US2] [US3] Implement `src/hooks/useCartPage.ts` managing `CartPageState.cart`, `CartPageState.loading`, `CartPageState.error`, `CartPageState.mutatingProductIds` (paired with a synchronous `useRef<Set<number>>` lock), and `CartPageState.pendingRemovalItem` per `data-model.md`: `AbortController`-backed initial/retry `getCart`, single-round-trip `updateQuantity`, `removeItem` (`DELETE` → `204` → `getCart` resync + toast), `syncFromCart` integration, and automatic `getCart` resync on `400`/`404`/`409` errors (`FR-002`, `FR-004`, `FR-009`, `FR-010`, `FR-011`, `FR-013`, `FR-014`)

---

## Phase 4: Cart UI Components, Page & Routes — User Stories 1, 2, 3, 4 (Priority: P1/P2) (Client SWE)

**Goal**: Compose responsive, accessible `/cart` UI (`CartItemRow`, `CartSummary`, `Cart`) with centralized currency formatting, issue warning badges, stepper clamp rules, custom remove dialog, and `/checkout` placeholder route.

**Independent Test**: `Cart.test.tsx` verifies loading skeleton, empty state + `/products` link, error + retry, populated items, price formatting, stepper bounds & clamping, double-submit lock, custom remove dialog, issue warnings + disabled checkout, and checkout navigation to `/checkout`.

- [x] T011 [P] [US1] [US2] [US4] Create `src/components/CartItemRow.tsx` rendering responsive mobile/desktop layout: clickable thumbnail with `onError` category-theme fallback (`themeFor`), clickable product name linking to `/products/${item.productId}`, localized category badge (`translateCategoryName`), unit price and authoritative `lineTotal` via `formatProductPrice`, live issue warning badges (`INACTIVE`, `OUT_OF_STOCK`, `INSUFFICIENT_STOCK`), accessible quantity stepper (`-`, `aria-live="polite"` quantity, `+`) respecting disable/clamp rules and per-row `isMutating` state, and always-enabled (unless mutating) Remove button (`FR-006`, `FR-007`, `FR-008`, `FR-009`, `FR-010`, `FR-011`, `FR-015`, `FR-018`)
- [x] T012 [P] [US1] [US4] Create `src/components/CartSummary.tsx` rendering authoritative `subtotal` and `totalPrice` via `formatProductPrice`, total item count, localized blocking-issues alert banner when any item is unavailable/out-of-stock/insufficient-stock, primary "Sipariş Ver" / "Proceed to Checkout" button (disabled when empty, `hasBlockingIssues`, or `isAnyMutating`; navigates to `/checkout` when valid), and secondary "Alışverişe Devam Et" / "Continue Shopping" link to `/products` (`FR-006`, `FR-007`, `FR-011`, `FR-015`, `FR-016`, `FR-018`)
- [x] T013 [US1] [US2] [US3] [US4] Create `src/pages/Cart.tsx` composing `useCartPage`, layout-stable `loading` skeleton (`role="status"`), `error` recovery alert (`role="alert"` + Retry), `empty` cart state ("Sepetiniz boş" / "Your cart is empty" + `/products` CTA), `success` 2-column responsive layout (`CartItemRow` list + `CartSummary`), and `ConfirmDialog` for item removal (`FR-002`..`FR-016`, `FR-018`)
- [x] T014 [US1] [US4] Wire `<Cart />` into `/cart` and add `<Route path="/checkout" element={<ProtectedRoute allowedRoles={["CUSTOMER"]}><AccountPlaceholder titleKey="checkout" /></ProtectedRoute>} />` in `src/App.tsx` (`FR-001`, `FR-016`)

**Checkpoint**: All Client production files are complete and wired into the router and providers.

---

## Phase 5: Automated QA & Quality Gates (Client QA)

**Purpose**: Achieve comprehensive Vitest + Testing Library coverage mapped to every requirement (`FR-001`..`FR-018`) and pass all mandatory static & test quality gates.

- [x] T015 [P] Create unit tests in `src/utils/cartHelpers.test.ts` covering `getCartItemIssue` priority (`INACTIVE` > `OUT_OF_STOCK` > `INSUFFICIENT_STOCK` > `null`), `canDecrementItem`, `canIncrementItem`, `getDecrementTarget` clamping (e.g., `qty=5, stock=3 -> 3`), `getCartBlockingIssues`, and `shouldResyncAfterCartError` (`400`/`404`/`409` vs `500`/network) (`FR-008`, `FR-010`, `FR-014`, `FR-015`, `SC-004`)
- [x] T016 [P] Create unit tests in `src/api/cartApi.test.ts` verifying `getCart` (with `AbortSignal`), `addCartItem` returning `CartResponse`, `updateCartItemQuantity` (`PUT /cart/items/{id}?quantity={q}` returning `CartResponse`), and `removeCartItem` (`DELETE /cart/items/{id}` resolving `void`) (`FR-002`, `FR-009`, `FR-010`, `FR-013`, `SC-001`)
- [x] T017 [P] [US5] Create unit tests in `src/context/CartProvider.test.tsx` covering `CUSTOMER` hydration on mount/login, `syncFromCart` updates, `ADMIN`/guest skip (`itemCount = 0`), logout reset to `0`, and graceful non-blocking fallback on background fetch failure (`FR-017`, `SC-006`)
- [x] T018 [P] [US3] Create component tests in `src/components/ConfirmDialog.test.tsx` verifying `role="dialog"`, `aria-modal="true"`, `aria-labelledby`/`aria-describedby`, Cancel button, `Escape` key dismissal, backdrop click dismissal, focus handling, confirm action, and disabled state while `isConfirming` (`FR-012`, `SC-002`)
- [x] T019 [P] [US5] Update `src/components/Navbar.test.tsx` and `src/pages/ProductDetail.test.tsx` to wrap with `CartContext.Provider`, verify Navbar desktop & mobile cart badge renders when `itemCount > 0` and hides when `0` / `ADMIN` / guest, and verify `ProductDetail` calls `syncFromCart` with `addCartItem`'s returned `CartResponse` (`FR-017`, `SC-006`)
- [x] T020 [P] [US1] [US2] [US3] [US4] Create comprehensive component & integration tests in `src/pages/Cart.test.tsx` covering: `CUSTOMER` RBAC vs guest/admin redirects (`FR-001`), `loading` skeleton (`FR-003`), `error` + Retry (`FR-004`), `empty` state + `/products` CTA (`FR-005`), populated items + `formatProductPrice` formatting + image fallback (`FR-006`, `FR-007`), `+`/`-` disable bounds & insufficient-stock decrement clamping (`FR-008`, `FR-009`, `FR-010`), per-row double-submit lock under rapid clicks (`FR-011`, `SC-003`), custom `ConfirmDialog` removal (asserting `window.confirm` is never called) + `DELETE` → `GET` resync + transition to empty (`FR-012`, `FR-013`, `SC-002`), `400`/`404`/`409` error toast + automatic cart resync (`FR-014`), unavailable/out-of-stock/insufficient-stock badges + disabled Checkout explanation (`FR-015`, `SC-004`), valid Checkout navigation to `/checkout` (`FR-016`), Navbar `syncFromCart` updates (`FR-017`), and bilingual `tr`/`en` rendering parity (`FR-018`, `SC-005`)
- [x] T021 Run `npm run lint`, `npm run build`, and `npm test` in `/Users/fatmanurpolat/Desktop/ecommerce-client` and verify zero lint errors, zero TypeScript/Vite build errors, and 100% passing Vitest suite (`SC-006`)

---

## Dependencies & Execution Order

- **Phase 1**: `T001`, `T002`, `T003` run in parallel; `T004` depends on `T001`.
- **Phase 2 (`US5`)**: `T005` depends on `T001`; `T006` depends on `T004`, `T005`; `T007` and `T008` run in parallel after `T005` (`T008` also depends on `T004`).
- **Phase 3**: `T009` runs in parallel with Phase 1/2; `T010` depends on `T002`, `T004`, `T005`.
- **Phase 4**: `T011` and `T012` run in parallel after `T001`, `T002`, `T003`; `T013` depends on `T009`, `T010`, `T011`, `T012`; `T014` depends on `T013`.
- **Phase 5 (QA)**: `T015`, `T016`, `T017`, `T018`, `T019`, `T020` can run in parallel once their respective production files are complete; `T021` runs last as the final quality gate.

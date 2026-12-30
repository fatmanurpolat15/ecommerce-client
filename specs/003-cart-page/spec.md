# Feature Specification: Cart Page (`003-cart-page`)

**Feature Branch**: `cart-page`  
**Created**: 2026-12-27  
**Status**: Ready for Implementation  
**Scope**: Phase 3 — 3.1 Cart Page (`/cart`), customer-protected `/checkout` placeholder route, live Navbar cart counter badge, and accessible cart item management (view, quantity adjustment, confirmed removal, issue warnings, and full async UI states).

---

## Clarifications

All five cross-repo product and contract decisions are finalized and locked:

1. **A1 — Additive Enriched Cart Data**: The cart view receives live product metadata (`name`, `price`, `lineTotal`, `imageUrl`, `categoryName`, `currency`, `availableQuantity`, `active`) and cart totals (`subtotal`, `totalPrice`, `currency`, `totalItemCount`) directly from the server on every cart read and add/update mutation. All displayed monetary values are authoritative server amounts formatted through the storefront's centralized currency formatter—zero client-side financial calculations.
2. **A2 — Unavailable, Out-of-Stock & Insufficient-Stock Cart Items**: Soft-deleted or missing products are automatically pruned by the server and omitted from the cart. Inactive (`active = false`), out-of-stock (`availableQuantity == 0`), and insufficient-stock (`quantity > availableQuantity`) items are **retained** in the cart list so the customer sees explicit warning badges ("Satışta Değil" / "Unavailable", "Tükendi" / "Out of Stock", "En fazla {{count}} adet mevcut" / "Only {{count}} available") and a disabled "Sipariş Ver" / "Proceed to Checkout" button with a clear explanation until every affected item is adjusted or removed. When `quantity > availableQuantity > 0`, clicking decrement (`-`) steps directly to `min(quantity - 1, availableQuantity)` so one action brings the quantity into valid stock; increment (`+`) is disabled whenever `quantity >= min(10, availableQuantity)`. Both `-` and `+` are disabled when an item is inactive or has `0` available stock, while the Remove action always stays enabled.
3. **A3 — Checkout Action Destination**: Clicking "Sipariş Ver" / "Proceed to Checkout" navigates to a customer-protected `/checkout` placeholder page ready for Feature `005-checkout-flow`.
4. **A4 — Navbar Live Cart Counter Badge**: A lightweight shared cart counter tracks `totalItemCount` (sum of quantities across all items in the cart; `0` and visually hidden when empty or when the user is not an authenticated customer). The badge renders on both desktop and mobile navigation cart links, hydrates on customer sign-in/session restore, updates immediately on product-detail add-to-cart and cart-page mutations, and resets to `0` on logout.
5. **A5 — Mutation Sync Strategy**: Adding an item or updating an item's quantity receives the updated cart directly in a single response. Removing an item returns an empty-body confirmation (`204 No Content`), after which the storefront refreshes the cart from the server. Any validation, not-found, or stock-conflict failure (`400`, `404`, `409`) displays a localized error notification and refreshes the cart from the server to stay synchronized with live inventory.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - View Cart Items, Totals & Async States (Priority: P1) 🎯 MVP

As an authenticated customer, I can visit `/cart` to review all items in my shopping cart—including each product's thumbnail (or category-themed fallback), clickable name, category, unit price, quantity, server-calculated line total, and order summary (subtotal and grand total)—with clear loading, empty, and error states across mobile, tablet, and desktop screens.

**Why this priority**: Viewing cart contents, authoritative totals, and recovery states (empty cart CTA, loading skeleton, error retry) is the core foundation of the Cart Page.

**Independent Test**: Open `/cart` as a `CUSTOMER` with (a) populated items, (b) an empty cart, (c) a slow network response, and (d) a failed network response; verify product links, centralized currency formatting, empty-cart "Start Shopping" CTA, loading skeleton, error retry button, and RBAC redirects for guests and admins.

**Acceptance Scenarios**:

1. **Given** an authenticated `CUSTOMER` with items in their cart, **When** they open `/cart`, **Then** a layout-stable loading skeleton appears first, followed by each item's thumbnail (or category fallback if image is missing/broken), clickable product name linking to `/products/:id`, localized category label, unit price, quantity, authoritative line total, and the order summary showing subtotal and grand total formatted in the active locale (`tr` / `en`).
2. **Given** an authenticated `CUSTOMER` whose cart is empty, **When** they open `/cart`, **Then** an explicit empty-cart state displays ("Sepetiniz boş" / "Your cart is empty") with a "Alışverişe Başla" / "Start Shopping" action linking to `/products`.
3. **Given** an authenticated `CUSTOMER` whose cart fetch fails due to a network or server error, **When** `/cart` loads, **Then** a localized error alert with a "Tekrar Dene" / "Retry" button appears, and clicking Retry re-fetches the cart.
4. **Given** an unauthenticated visitor or an authenticated `ADMIN`, **When** they navigate to `/cart` or `/checkout`, **Then** guests are redirected to `/login` (preserving return path) and admins receive a forbidden notification and are redirected to `/products`.

---

### User Story 2 - Adjust Item Quantities with Stock, Limit & Concurrency Guards (Priority: P1)

As an authenticated customer, I can increase or decrease any active in-stock item's quantity directly on `/cart` using accessible `-` / `+` controls, protected against invalid bounds (`1..10`), live stock limits, and double-submission races, with immediate server-authoritative updates to line totals, order totals, and the Navbar badge.

**Why this priority**: Updating quantities is the primary interactive action on a shopping cart and must prevent overselling, race conditions, and stale totals.

**Independent Test**: On `/cart`, click `+` and `-` on active items, verify disabled states at `quantity === 1` and `quantity >= min(10, availableQuantity)`, verify rapid double-clicks on the same row send only one in-flight request while disabling that row's controls, verify insufficient-stock decrement clamping, and verify `400`/`404`/`409` responses trigger a localized error toast plus cart resync.

**Acceptance Scenarios**:

1. **Given** an active cart item with `quantity = 2` and `availableQuantity = 5`, **When** the customer clicks `+`, **Then** the row enters a pending/disabled state, sends a quantity update for `3`, updates the item quantity, line total, subtotal, grand total, and Navbar cart badge immediately from the server response.
2. **Given** an active cart item with `quantity = 1`, **When** the cart renders, **Then** the `-` button is disabled (customers remove items via the explicit Remove control).
3. **Given** an active cart item with `quantity = 10` (or `quantity === availableQuantity`), **When** the cart renders, **Then** the `+` button is disabled.
4. **Given** a row mutation is currently in flight for product A, **When** the customer rapidly clicks `+`, `-`, or Remove on product A again, **Then** duplicate requests for product A are prevented until the active request settles.
5. **Given** an active cart item has `quantity = 5` while live `availableQuantity = 3`, **When** the customer clicks `-`, **Then** the system requests `quantity = 3` (`min(quantity - 1, availableQuantity)`), bringing the item within valid stock in one click.
6. **Given** a quantity update fails with HTTP `400`, `404`, or `409` (e.g., stock dropped or item was removed in another tab), **When** the error is received, **Then** a localized error toast is displayed and the cart automatically resynchronizes from the server.

---

### User Story 3 - Remove Items via Accessible Confirmation Dialog (Priority: P1)

As an authenticated customer, I can remove any item (including inactive or out-of-stock items) from my cart via an explicit, accessible custom confirmation dialog (never a browser-native `window.confirm`), preventing accidental deletion while keeping totals and the Navbar badge synchronized.

**Why this priority**: Safe item removal is essential both for normal cart editing and for clearing unavailable/out-of-stock items that block checkout.

**Independent Test**: Click Remove on a cart item, verify a custom accessible dialog (`role="dialog"`, `aria-modal="true"`) opens, verify Cancel / Escape / backdrop click dismisses without mutating, and verify Confirm deletes the item, refreshes the cart, updates the Navbar badge, shows a success toast, and transitions to the empty-cart state when the last item is removed.

**Acceptance Scenarios**:

1. **Given** a customer clicks the Remove button on a cart item, **When** the confirmation dialog opens, **Then** it renders as a custom modal dialog (`role="dialog"`, `aria-modal="true"`) displaying the item name, a Cancel action, and a Confirm Remove action without invoking `window.confirm`.
2. **Given** the confirmation dialog is open, **When** the customer clicks Cancel, presses `Escape`, or clicks the backdrop, **Then** the dialog closes, focus returns cleanly, and no deletion request is sent.
3. **Given** the confirmation dialog is open, **When** the customer confirms removal, **Then** the delete request runs with double-submit protection, the cart refreshes from the server, the Navbar badge updates, a localized success toast appears, and if the cart is now empty the empty-cart view renders.

---

### User Story 4 - Unavailable / Stock-Issue Warnings & Checkout Readiness (Priority: P2)

As an authenticated customer, if any item in my cart has become unavailable, out of stock, or exceeds current stock since I added it, I see clear warning badges on the affected rows and the "Sipariş Ver" / "Proceed to Checkout" button is disabled with an explanation until I fix or remove those items; once all items are valid, clicking "Sipariş Ver" / "Proceed to Checkout" takes me to `/checkout`.

**Why this priority**: Preventing broken checkout attempts while clearly guiding customers to fix stock or availability issues avoids frustration and abandoned orders.

**Independent Test**: Render `/cart` with (a) an inactive item, (b) an out-of-stock item, (c) an insufficient-stock item, and (d) all valid items; verify exact localized warning badges, disabled stepper states, disabled checkout button + explanatory message, and navigation to `/checkout` once all issues are cleared.

**Acceptance Scenarios**:

1. **Given** a cart item has `active = false`, **When** `/cart` renders, **Then** the item displays an "Unavailable" / "Satışta Değil" badge, both `-` and `+` buttons are disabled, Remove stays enabled, and Checkout is disabled with an explanatory notice.
2. **Given** a cart item is active with `availableQuantity = 0`, **When** `/cart` renders, **Then** the item displays an "Out of Stock" / "Tükendi" badge, both `-` and `+` buttons are disabled, Remove stays enabled, and Checkout is disabled with an explanatory notice.
3. **Given** a cart item is active with `quantity > availableQuantity > 0`, **When** `/cart` renders, **Then** the item displays an "Only {{count}} available" / "En fazla {{count}} adet mevcut" badge, `+` is disabled, `-` stays enabled (clamping to `availableQuantity`), Remove stays enabled, and Checkout is disabled with an explanatory notice.
4. **Given** all items in the cart are active and within available stock (`1 <= quantity <= availableQuantity`), **When** the customer clicks "Sipariş Ver" / "Proceed to Checkout", **Then** the application navigates to `/checkout`, rendering the customer-protected Checkout placeholder view.

---

### User Story 5 - Live Navbar Cart Counter Badge (Priority: P2)

As an authenticated customer, I see the live total item count on the Cart link in the navigation bar (both desktop and mobile menu) whenever my cart has one or more items, staying in sync automatically when I sign in, add items from Product Detail, adjust or remove items on `/cart`, or log out.

**Why this priority**: Persistent cart count visibility gives immediate feedback across the storefront and increases checkout conversion.

**Independent Test**: Sign in as a `CUSTOMER` and verify Navbar cart badge hydrates from server count, increments immediately after adding from Product Detail, updates immediately after quantity change or deletion on `/cart`, hides when count is `0` or when signed in as `ADMIN`/guest, and resets to `0` on logout.

**Acceptance Scenarios**:

1. **Given** an authenticated `CUSTOMER` with `totalItemCount = 3`, **When** the Navbar renders (desktop and mobile menu), **Then** the Cart link displays a visible badge showing `3` with an accessible localized label.
2. **Given** an authenticated `CUSTOMER` with an empty cart (`totalItemCount = 0`), **When** the Navbar renders, **Then** no count badge is shown on the Cart link.
3. **Given** a `CUSTOMER` adds 2 units of a product on the Product Detail page, **When** the add-to-cart request succeeds, **Then** the Navbar cart badge immediately reflects the new `totalItemCount` from the server response without requiring a page reload.
4. **Given** a `CUSTOMER` logs out (or session expires), **When** session state clears, **Then** the cart counter resets immediately to `0`.

---

### Edge Cases

- **Broken or missing product image**: Displays the category-themed gradient and uppercase category initial fallback without broken-image icons.
- **Last item removed**: Cart view smoothly transitions to the localized empty-cart view and hides the Navbar count badge.
- **Concurrent edits across two tabs**: Updating a product already deleted in another tab returns `404 Not Found`; the UI displays a localized toast and resynchronizes from `GET /api/v1/cart` so the stale row disappears.
- **Row mutation in flight when clicking Checkout**: Checkout button is disabled while any cart row mutation is in flight to prevent navigating to checkout with stale quantities.
- **Language switch (`tr` ↔ `en`)**: All labels, badges, confirmation dialog text, currency formatting, and ARIA labels switch cleanly with zero missing keys.
- **Keyboard-only navigation**: Quantity controls, Remove button, confirmation dialog (focus movement, `Tab`/`Shift+Tab`, `Escape` dismissal, focus return), and Checkout CTA are all operable via keyboard with visible focus rings.

---

## Requirements *(mandatory)*

### Functional Requirements (EARS Format)

- **FR-001**: The system MUST restrict access to `/cart` and `/checkout` exclusively to authenticated users with role `CUSTOMER`, redirecting unauthenticated visitors to `/login` (preserving return path) and redirecting `ADMIN` users to `/products` with a localized forbidden error notification.
- **FR-002**: WHEN an authenticated `CUSTOMER` opens `/cart`, the system MUST fetch the customer's live cart from the server (with request cancellation on unmount/re-fetch) and render explicit `loading`, `empty`, `error`, and `success` states.
- **FR-003**: WHILE `/cart` is loading initial data, the system MUST display a layout-stable loading skeleton with an accessible status announcement (`role="status"`).
- **FR-004**: IF fetching the cart on `/cart` fails, THEN the system MUST display a localized error alert (`role="alert"`) and provide a Retry button that re-fetches the cart.
- **FR-005**: WHEN the customer's cart contains zero items, the system MUST render a localized empty-cart state ("Sepetiniz boş" / "Your cart is empty") with a "Alışverişe Başla" / "Start Shopping" link navigating to `/products`.
- **FR-006**: WHEN the customer's cart contains one or more items, the system MUST render each item with its thumbnail (or category-themed fallback on missing/failed image), clickable product name linking to `/products/:id`, localized category label, unit price, quantity stepper (`-`, current quantity, `+`), authoritative line total, and Remove button, alongside an order summary showing authoritative subtotal and grand total.
- **FR-007**: The system MUST format every monetary value on `/cart` (unit price, line total, subtotal, grand total) exclusively through the centralized currency formatter using server-returned amounts and currency codes, without computing independent financial totals in client JavaScript.
- **FR-008**: WHILE an item is active and has `availableQuantity > 0`, the system MUST disable the `-` button when `quantity === 1` and disable the `+` button when `quantity >= min(10, availableQuantity)`.
- **FR-009**: WHEN a customer clicks `+` on an eligible cart item, the system MUST submit a quantity update for `quantity + 1` and apply the server-returned updated cart to both the Cart Page and the Navbar counter in a single round-trip.
- **FR-010**: WHEN a customer clicks `-` on an eligible cart item, the system MUST submit a quantity update for `max(1, min(quantity - 1, availableQuantity))` and apply the server-returned updated cart to both the Cart Page and the Navbar counter in a single round-trip.
- **FR-011**: WHILE a quantity update or removal request is in flight for a specific cart item, the system MUST lock that item against duplicate submissions (both synchronous handler guard and disabled row controls with visible pending feedback) and disable the Checkout CTA until all in-flight row mutations settle.
- **FR-012**: WHEN a customer clicks Remove on a cart item, the system MUST open a custom accessible confirmation dialog (`role="dialog"`, `aria-modal="true"`, `Escape` key and backdrop dismissal, Cancel button, and keyboard focus management) and MUST NOT use `window.confirm`.
- **FR-013**: WHEN a customer confirms item removal in the confirmation dialog, the system MUST send the remove request (`DELETE`), refresh the cart from the server on success (`204 No Content`), update the Navbar cart badge, and display a localized confirmation toast.
- **FR-014**: IF a cart quantity update or removal fails with HTTP `400`, `404`, or `409`, THEN the system MUST display a localized error toast derived from the normalized API error and automatically re-fetch the cart from the server to resynchronize displayed items, stock limits, and totals.
- **FR-015**: WHILE any cart item is inactive (`active = false`), out of stock (`availableQuantity == 0`), or exceeds available stock (`quantity > availableQuantity`), the system MUST display the corresponding localized warning badge ("Satışta Değil" / "Unavailable", "Tükendi" / "Out of Stock", or "En fazla {{count}} adet mevcut" / "Only {{count}} available"), disable both `-` and `+` on inactive or zero-stock items while keeping Remove enabled, and disable "Sipariş Ver" / "Proceed to Checkout" with a clear localized explanation.
- **FR-016**: WHEN the cart has at least one item, zero blocking availability/stock issues, and zero in-flight row mutations, clicking "Sipariş Ver" / "Proceed to Checkout" MUST navigate the customer to `/checkout` (rendered as a customer-protected placeholder view).
- **FR-017**: WHILE a user is authenticated as `CUSTOMER` and `totalItemCount > 0`, the system MUST display a live cart count badge on the Cart link in both desktop and mobile navigation, hydrated upon customer authentication, updated immediately after Product Detail add-to-cart and Cart Page mutations, and reset to `0` upon logout or non-customer sessions.
- **FR-018**: The system MUST provide complete bilingual localization (`tr` and `en`) for all visible cart copy, badges, dialog labels, toasts, and accessibility attributes (`aria-label`), and MUST maintain responsive, overflow-free layouts across mobile, tablet, and desktop viewports.

---

### Key Entities

- **Cart**: Customer's active shopping cart containing keyed cart items, server-calculated subtotal, server-calculated grand total, currency code, and total item quantity count.
- **Cart Item**: A single product line inside the cart with product identity, live display metadata (name, image, category, currency), authoritative unit price and line total, selected quantity (`1..10`), live stock count, and active availability flag.
- **Cart Item Issue**: Derived UI classification (`INACTIVE`, `OUT_OF_STOCK`, `INSUFFICIENT_STOCK`, or none) determining item warning badges, stepper disable rules, and checkout eligibility.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An authenticated customer can view their cart, adjust an item's quantity, and observe updated line total, grand total, and Navbar badge in 1 network round-trip per quantity change.
- **SC-002**: 100% of cart removal actions require explicit confirmation through the custom accessible dialog (`0` uses of `window.confirm`) and support keyboard dismissal (`Escape` / Cancel).
- **SC-003**: Rapid double-clicks on any row's `+`, `-`, or Remove controls produce at most 1 in-flight API request per product until settled.
- **SC-004**: 100% of unavailable, out-of-stock, and insufficient-stock cart states disable checkout with a visible localized explanation, and 0 client-side floating-point totals are computed.
- **SC-005**: All 4 async states (`loading`, `empty`, `error`, `success`), all bilingual keys (`tr` and `en`), and responsive mobile/tablet/desktop layouts render without overflow or accessibility regressions.
- **SC-006**: `npm run lint`, `npm run build`, and `npm test` all pass with zero errors and full automated Vitest + Testing Library coverage across cart utilities, API client, CartProvider, Navbar badge, ConfirmDialog, and Cart Page flows.

---

## Assumptions

- Existing authentication (`AuthProvider`), Axios client (`axiosInstance.ts`), centralized error mapping (`apiErrorMessage.ts`), centralized currency formatting (`currency.ts`), category theming/translation (`categoryTheme.ts`, `categoryLabel.ts`), and toast notifications (`sonner`) are reused as-is.
- Coupons, shipping fee estimation, and payment submission belong to later Phase 3 features (`005-checkout-flow`) and are explicitly out of scope for `003-cart-page`.

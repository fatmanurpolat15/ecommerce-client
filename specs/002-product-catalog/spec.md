# Feature Specification: Product Catalog, Discovery & Product Detail (Storefront Experience)

**Feature Branch**: `002-product-catalog`

**Created**: 2026-12-07

**Status**: Approved

**Input**: Phase 2 (2.1–2.5): Storefront product catalog listing and pagination, keyword search, multi-category filter (desktop sidebar and mobile drawer), price range filter, active filter indicators, product detail page, stock visibility, and add-to-cart experience in Turkish and English.

## Clarifications

### Session 2026-12-07

- Q: Should keyword search, multi-category selection, and optional price range filters combine together simultaneously or remain mutually exclusive? → A: Unified combined filtering is required: keyword search, multi-category selection, and optional single-sided or two-sided price bounds MUST combine together simultaneously without resetting each other, eliminating category-alias substring interception and artificial maximum price workarounds.
- Q: How should inactive products (`active = false`) versus active out-of-stock products (`active = true`, `stock = 0`) appear in catalog cards and product detail pages? → A: Inactive (`active = false`) products are excluded from public catalog listings; if a visitor opens an inactive product directly via its detail URL, it renders clearly as Unavailable ("Satışta Değil" / "Unavailable") with purchase controls disabled. Active products with zero available stock (`active = true`, `availableQuantity = 0`) remain visible in catalog listings, search, and filter results AND display a prominent Out of Stock ("Tükendi" / "Out of Stock") badge on both the product card and the product detail page.
- Q: Should search query and page number persist in the URL, and is user-selectable sorting in scope for Phase 2? → A: Both search query (`q`) and page number (`page`) MUST persist in URL query parameters alongside `categories`, `min`, and `max` so Back navigation from Product Detail and shared URLs restore the exact catalog view. User-selectable sorting is deferred to a future phase (retaining newest-first ordering).
- Q: How should the storefront handle malformed URL query parameters and mobile filter drawer validation errors? → A: The storefront MUST gracefully sanitize malformed URL query parameters (such as negative prices, `min > max`, non-numeric category IDs or page numbers, and out-of-bounds pages) without crashing or rendering invalid badges, and MUST keep the mobile filter drawer open whenever a price validation error occurs so the shopper can read and fix the error inline.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browsing the Product Catalog & Navigating Pages (Priority: P1)

A shopper visits the storefront catalog without signing in, views a responsive grid of product cards with localized category labels, stock-out badges for out-of-stock active items, and formatted prices, sees how many products match, and moves smoothly between pages with URL state preserved.

**Why this priority**: The product catalog page is the default storefront landing experience; every shopping journey begins with browsing available products clearly across mobile, tablet, and desktop screens.

**Independent Test**: Can be fully tested by opening the catalog page as an unauthenticated visitor across mobile and desktop viewports in both Turkish and English, verifying loading skeletons, product cards (including "Out of Stock" badges for zero-stock active items and fallback visuals for missing/broken images), total count badge, URL-synced pagination controls, empty state, and error recovery state with retry.

**Acceptance Scenarios**:

1. **Given** the storefront catalog contains 26 active products and displays 12 products per page, **When** a shopper opens the catalog page, **Then** the shopper first sees layout-stable loading placeholders and then sees 12 product cards displaying each product's image (or category-themed fallback visual if missing or broken), localized category badge, product name, short description preview, locale-formatted price, and a prominent "Tükendi" / "Out of Stock" badge on any active product with `0` available stock, plus a total count indicator of 26 products.
2. **Given** the catalog spans multiple pages, **When** the shopper clicks "Next" on page 1, **Then** the URL updates with the new page number, page 2 loads with the next slice of products, the page indicator updates to "Page 2 of 3", and "Previous" becomes enabled.
3. **Given** the shopper is on the first page (or last page), **When** pagination controls are rendered, **Then** "Previous" is disabled on the first page and "Next" is disabled on the last page; if there is only one page of results, pagination controls are hidden.
4. **Given** the catalog request fails due to a network or server error, **When** the page finishes attempting to load, **Then** the shopper sees a clear localized error alert with a working "Retry" action and does NOT see a conflicting "No products found" empty-catalog message.

---

### User Story 2 - Viewing Product Details, Stock Status & Adding to Cart (Priority: P1)

A shopper clicks any product card (or opens a direct product link) to inspect its full description, full-size visual, formatted price, and real-time stock status, selects a valid quantity, and adds the product to their cart (or receives clear unavailable/out-of-stock or role-appropriate guidance).

**Why this priority**: The product detail page bridges catalog discovery and cart conversion; accurate stock vs. unavailable feedback, quantity constraints, double-submit protection, and clear guest/admin handling are essential to buyer trust.

**Independent Test**: Can be fully tested by navigating from a product card to its detail page, opening a direct link, testing invalid/non-existent product links, switching locales, and exercising quantity selection and Add-to-Cart as a Guest, Customer, and Administrator across in-stock, low-stock, active out-of-stock, and inactive products.

**Acceptance Scenarios**:

1. **Given** a shopper clicks or activates a product card on the catalog page, **When** the product detail page loads, **Then** the shopper sees a layout-stable loading skeleton followed by the product's name, localized category badge, full description (or localized fallback when empty), locale-formatted price, image (or category-themed fallback if missing or broken), and stock status badge.
2. **Given** an active in-stock product has 10 available units and the user is signed in as a Customer, **When** the customer adjusts the quantity selector between 1 and 10 (respecting the `min(10, available stock)` cap) and clicks "Add to Cart", **Then** the button disables with a loading indicator while the request runs, and upon success displays a localized confirmation notification.
3. **Given** an active product has 0 available units (including when no stock record exists), **When** any visitor opens its detail page, **Then** the page displays a clear "Tükendi" / "Out of Stock" indicator and disables both the quantity selector and the "Add to Cart" button.
4. **Given** an inactive (`active = false`) non-deleted product is opened directly via its URL, **When** the product detail page loads, **Then** the page displays a distinct "Satışta Değil" / "Unavailable" indicator and disables both the quantity selector and the "Add to Cart" button.
5. **Given** an unauthenticated visitor opens an active in-stock product's detail page, **When** the visitor clicks "Add to Cart", **Then** the storefront displays a localized informational notification explaining that sign-in is required and navigates the visitor to the login page while remembering the product detail page as the return destination.
6. **Given** an authenticated Administrator opens a product detail page, **When** the page renders, **Then** both the quantity selector and "Add to Cart" button are disabled and a concise localized note explains that cart actions are only available to customer accounts.
7. **Given** a visitor navigates to a product detail page from the catalog page (with search, category, price, and/or page query parameters active), **When** the visitor clicks "Back to Products", **Then** the storefront returns to the previous catalog page restoring the exact search, filter, and page state; **And Given** a visitor opened the product link directly in a new tab, **When** they click "Back to Products", **Then** they are safely routed to the catalog page.
8. **Given** a visitor opens an invalid product URL (non-numeric, zero, or negative identifier) or a product that does not exist, **When** the page resolves, **Then** the storefront renders a localized "Product not found" view with a direct link back to the catalog.

---

### User Story 3 - Searching Products by Keyword (Priority: P2)

A shopper enters a product keyword in the search bar and submits the search—alone or alongside active category and price filters—seeing the search term reflected in the URL and active filter indicators so results can be refined, shared, or revisited cleanly.

**Why this priority**: Search is the fastest discovery mechanism for goal-oriented shoppers looking for a specific brand, model, or product name.

**Independent Test**: Can be fully tested by submitting matching keywords, mixed-case keywords, non-matching keywords, combining keywords with category and price filters, reloading or sharing the URL, and clearing searches while verifying loading feedback, result counts, and empty states.

**Acceptance Scenarios**:

1. **Given** a shopper is on the catalog page, **When** the shopper types "MacBook" into the search box and submits, **Then** the URL updates to persist the search keyword (`q`), pagination resets to page 1, a searching status indicator appears, and only matching active products are displayed.
2. **Given** a shopper already has categories and/or a price range selected, **When** the shopper submits a search keyword, **Then** the selected categories and price bounds remain active and combine with the keyword search simultaneously.
3. **Given** a shopper submits a search term with no matching products, **When** results load, **Then** the storefront displays an explicit localized "No products found" empty state with an action to reset active filters.
4. **Given** a shopper submits a new search while a previous catalog request is still in flight, **When** the new request starts, **Then** the superseded read request is cancelled so stale results never overwrite newer results.

---

### User Story 4 - Filtering by Multiple Categories (Desktop Sidebar & Mobile Drawer) (Priority: P2)

A shopper filters the catalog by selecting one or more categories from the desktop sidebar or mobile filter drawer—preserving any active search keyword and price range—can filter a long category list locally, sees active selections as removable badges, and can clear individual categories or all filters in one click.

**Why this priority**: Multi-category filtering lets shoppers compare products across adjacent hardware categories and works seamlessly across both desktop and mobile viewports.

**Independent Test**: Can be fully tested on both desktop (sticky sidebar) and mobile (slide-over drawer with backdrop and Escape key dismissal), toggling multiple categories alongside search and price filters, verifying URL synchronization, active badges, status summary text, and clear actions.

**Acceptance Scenarios**:

1. **Given** a shopper on a desktop viewport views the catalog sidebar, **When** the shopper checks "Computers" and "Phones", **Then** the URL updates to reflect both selected categories (preserving any active search keyword and price range), the catalog resets to page 1 showing matching active products from either category, active filter badges appear for both categories, and a localized status summary describes the active selection.
2. **Given** a shopper on a mobile viewport taps the "Filters" button, **When** the filter drawer opens, **Then** background scrolling is locked, the shopper can toggle categories inside the drawer, and pressing `Escape`, tapping the backdrop, or tapping the close button dismisses the drawer; the mobile "Filters" button displays the active filter count badge.
3. **Given** multiple categories are selected, **When** the shopper clicks the remove icon on one category badge, **Then** only that category is removed and the catalog refreshes; **When** the shopper clicks "Clear Selection" or "All Categories", **Then** all category selections are cleared while keeping unrelated filters intact unless "Clear All" is used.
4. **Given** the store has more than 5 categories, **When** the shopper types into the category filter search input inside the sidebar, **Then** the category checklist narrows immediately in either localized or original category names.

---

### User Story 5 - Filtering by Price Range & Restoring Shared Catalog Views (Priority: P2)

A shopper enters a minimum price, a maximum price, or both in the price range form—alone or combined simultaneously with keyword search and selected categories—receives immediate localized validation feedback for invalid inputs, and sees active price ranges formatted in the active locale and currency.

**Why this priority**: Price filtering helps shoppers stay within budget and combine price boundaries with keyword search and category selections without awkward workarounds.

**Independent Test**: Can be fully tested by submitting valid two-sided ranges, minimum-only and maximum-only bounds, negative values, and `min > max` inputs across both desktop sidebar and mobile filter drawer, verifying validation messages, mobile drawer persistence on error, formatted active filter badges, URL restoration, and clear actions.

**Acceptance Scenarios**:

1. **Given** a shopper enters a minimum price of 5,000 and maximum price of 15,000 and clicks "Apply", **When** the filter is applied, **Then** the URL updates with the bounds (preserving active search and categories), the catalog resets to page 1 showing matching products, and an active filter badge displays the formatted price range in the active locale and currency.
2. **Given** a shopper enters a minimum price greater than the maximum price (e.g., 20,000 and 5,000) or a negative value, **When** the shopper submits the price filter, **Then** no catalog request is sent, a localized accessible error alert explains the problem inline, and on mobile the filter drawer remains open so the shopper can read and fix the error.
3. **Given** a shopper enters only a minimum price (or only a maximum price) and submits, **When** the filter is applied, **Then** the active badge and status summary clearly express "X and above" (or "Up to Y") in the active locale without injecting an artificial upper or lower limit.
4. **Given** a price filter is active alongside a search keyword and selected categories, **When** the shopper clears only the price filter, **Then** the price inputs and price badge clear while the search keyword and selected categories remain active.

---

### Edge Cases

- **Broken or missing product images**: If a product's image URL is empty or fails to load on either a product card or the product detail page, the storefront falls back to a clean category-themed placeholder visual without showing a broken-image icon.
- **Active out-of-stock vs. inactive products**: Active products with `0` available stock stay visible in the catalog grid with a clear "Tükendi" / "Out of Stock" badge on `ProductCard` and show "Tükendi" / "Out of Stock" with disabled controls on `ProductDetail`. Inactive (`active = false`) products do not appear in catalog listings, and if opened via direct link render "Satışta Değil" / "Unavailable" with disabled controls on `ProductDetail`.
- **Rapid repeated clicks on Add-to-Cart**: Clicking or pressing Enter repeatedly on "Add to Cart" while a request is in flight never triggers duplicate cart additions; the button remains locked with pending feedback until the request finishes, and the mutating request is never aborted mid-flight.
- **Add-to-Cart failure recovery**: If adding to cart fails due to insufficient stock, exceeding the 10-unit cumulative cart limit, server error, or network loss, a localized error toast is displayed and the button re-enables so the shopper can adjust quantity or retry.
- **Detail page load failure vs. not found**: When product detail or non-404 stock loading fails (such as a server or network error), the shopper sees an error alert with a working "Retry" button; when the product itself is missing or the URL ID is invalid, the shopper sees the dedicated "Product not found" view.
- **Switching product detail routes rapidly**: Navigating directly from one product detail URL to another resets quantity selection to 1, resets image-error state, cancels any in-flight fetch for the previous product, and loads the new product cleanly.
- **Catalog fetch error vs. empty results**: When loading the catalog fails due to an API or network error, the storefront displays a dedicated localized error alert with a working "Retry" button and never displays a conflicting "No products found" empty-catalog view simultaneously.
- **Category directory load failure**: If the category list fails to load on initial page entry, the catalog products remain usable and the sidebar/drawer communicates the category load failure gracefully with a non-blocking fallback instead of failing silently or breaking the page.
- **Mobile drawer validation UX**: Submitting an invalid price range inside the mobile filter drawer keeps the drawer open so the validation error is visible and fixable, closing only after a valid filter is applied or the user explicitly dismisses the drawer.
- **Direct URL with malformed filter or page parameters**: Opening a shared or manually edited catalog URL containing malformed values (such as negative prices, `min > max`, non-numeric category IDs, non-numeric or `< 1` page numbers, or out-of-bounds page numbers) sanitizes invalid values gracefully—discarding invalid filter bounds, normalizing invalid pages to page 1, and recovering out-of-bounds pages back into valid bounds—without crashing or displaying nonsensical filter badges.
- **Bilingual parity and accessibility**: Switching between Turkish (`tr`) and English (`en`) immediately updates all page titles, product counts, category names, stock/unavailable badges, price formatting, filter labels, badges, status messages, error alerts, toast notifications, and screen-reader `aria-label` attributes.

## Requirements *(mandatory)*

### Functional Requirements

#### Catalog Listing, Cards & Pagination (2.1)

- **FR-001**: WHEN any visitor opens the product catalog page, THE SYSTEM SHALL render it publicly without requiring authentication inside the standard storefront navigation layout.
- **FR-002**: WHILE catalog products are loading, THE SYSTEM SHALL display layout-stable loading placeholders matching the responsive product grid structure (1 column on mobile, 2 on small/medium screens, 3 on extra-large screens) with no horizontal overflow.
- **FR-003**: WHEN catalog products finish loading with one or more results, THE SYSTEM SHALL display each product as an accessible navigable card showing its image (falling back to a category-themed placeholder visual if the URL is empty or fails to load), localized category badge, product name, optional description preview, and centrally formatted price in the product's currency and active locale, along with the total matching product count.
- **FR-004**: WHEN an active product in the catalog listing has zero available stock (`availableQuantity === 0`), THE SYSTEM SHALL keep the product card visible in the catalog grid and display a prominent localized "Out of Stock" ("Tükendi" / "Out of Stock") badge on the card; inactive (`active = false`) products are excluded from catalog listings by the backend.
- **FR-005**: WHEN the total number of catalog pages is greater than 1, THE SYSTEM SHALL display accessible pagination controls with localized "Previous", "Next", "Page X of Y" indicators, and localized navigation `aria-label`, disabling "Previous" on the first page, disabling "Next" on the last page, and disabling both while loading.
- **FR-006**: IF a catalog request completes with zero products and no error, THEN THE SYSTEM SHALL display an explicit localized empty state explaining that no products were found and, when any search, category, or price filter is active, offer a clear action to reset all filters.
- **FR-007**: IF a catalog request fails due to a network or server error, THEN THE SYSTEM SHALL display a dedicated localized error alert with a working "Retry" action and SHALL NOT render the empty-results view simultaneously.

#### Search, Categories & Price Filtering (2.2, 2.3, 2.4)

- **FR-008**: WHEN a shopper submits a keyword in the catalog search bar, THE SYSTEM SHALL persist the trimmed keyword (`q`) in URL query parameters, reset pagination to page 1, indicate an active search state, cancel any superseded in-flight catalog read request, and display matching products.
- **FR-009**: WHEN a shopper selects or deselects categories in the desktop sidebar or mobile filter drawer, THE SYSTEM SHALL toggle multi-category selection, reset pagination to page 1, update URL query parameters (`categories`), display removable active filter badges and a localized filter summary, and refresh the product list.
- **FR-010**: WHEN a shopper combines keyword search (`q`), selected categories (`categories`), and optional price bounds (`min`, `max`), THE SYSTEM SHALL preserve and apply all active criteria simultaneously in a single catalog request without clearing sibling filters or intercepting search keywords as category aliases.
- **FR-011**: WHEN a shopper searches, filters, changes catalog pages, shares a catalog URL, or navigates back from a product detail page, THE SYSTEM SHALL persist `q`, `categories`, `min`, `max`, and `page` in URL query parameters as the single source of truth so the exact catalog view is restored; user-selectable sorting controls are deferred to a future phase (retaining newest-first ordering).
- **FR-012**: WHEN the available category list contains more than 5 items, THE SYSTEM SHALL provide a local category search input within the filter panel that filters visible categories against both their localized and original names.
- **FR-013**: WHEN a shopper opens the filter panel on a mobile viewport, THE SYSTEM SHALL present it as an accessible modal drawer with localized close label that locks background scrolling, displays the count of active filters on the trigger button, and closes via the close button, backdrop tap, or `Escape` key.
- **FR-014**: WHEN a shopper submits a price range filter, THE SYSTEM SHALL validate that entered bounds are non-negative numbers and that minimum price does not exceed maximum price; IF validation fails, THEN THE SYSTEM SHALL block the request, display a localized inline error alert, and keep the mobile filter drawer open when used on mobile.
- **FR-015**: WHEN a valid price range (two-sided, minimum-only, or maximum-only) is applied, THE SYSTEM SHALL update URL query parameters (`min` and/or `max`), reset pagination to page 1, display the formatted range in active filter badges and status text using the centralized locale-aware currency formatter (handling min-only, max-only, and two-sided ranges cleanly), and allow clearing the price filter independently or clearing all filters together.
- **FR-016**: IF a shopper opens a catalog URL containing malformed filter or pagination parameters (such as negative prices, `min > max`, non-numeric category IDs, non-numeric or `< 1` page numbers, or an out-of-bounds page number when results exist), THEN THE SYSTEM SHALL sanitize invalid parameters gracefully—ignoring invalid filter bounds, falling back to page 1 for invalid page values, and recovering out-of-bounds pages into valid page bounds—without crashing or displaying invalid filter badges.

#### Product Detail & Add-to-Cart Experience (2.5)

- **FR-017**: WHEN a shopper activates a product card by pointer click or keyboard (`Enter`), THE SYSTEM SHALL navigate to that product's detail page using a semantic link.
- **FR-018**: WHEN any visitor (guest, customer, or administrator) opens a product detail route, THE SYSTEM SHALL render it publicly inside the standard storefront navigation layout without requiring authentication.
- **FR-019**: WHEN a visitor clicks "Back to Products" on the product detail page, THE SYSTEM SHALL return one step in browser history if the visitor arrived from an in-app page (restoring exact URL-persisted search, category, price, and page state); IF opened directly without in-app history, THEN THE SYSTEM SHALL navigate safely to the catalog page.
- **FR-020**: WHILE product detail and stock data are loading, THE SYSTEM SHALL render a layout-stable loading skeleton with an accessible status announcement; WHEN the product identifier changes or the user leaves the page, THE SYSTEM SHALL cancel in-flight read requests.
- **FR-021**: IF the product detail URL contains an invalid identifier (non-numeric, zero, or negative) OR the product is not found, THEN THE SYSTEM SHALL render a localized "Product not found" view with a direct navigation link to the catalog page.
- **FR-022**: IF loading the product detail or stock status fails due to a non-404 error (server error or network interruption), THEN THE SYSTEM SHALL render a localized error alert and a "Retry" button that re-attempts loading.
- **FR-023**: WHEN product detail and stock data load successfully, THE SYSTEM SHALL display the product name as the primary page heading, localized category badge, description (or localized fallback when blank), centrally formatted price in the product's currency and active locale, and product image (or category-themed fallback visual if missing or broken).
- **FR-024**: WHEN a product is active and has available stock greater than 3, THE SYSTEM SHALL display a generic localized "In Stock" ("Stokta" / "In Stock") badge without exposing the exact inventory count; WHEN a product is active and has between 1 and 3 units remaining (`1 <= availableQuantity <= 3`), THE SYSTEM SHALL display a distinct low-stock badge showing the remaining count ("Son {{count}} adet" / "Only {{count}} left"); WHEN a product is active and has `0` available stock (including when no inventory record exists), THE SYSTEM SHALL display a clear "Out of Stock" ("Tükendi" / "Out of Stock") indicator and disable purchase controls; WHEN a product is inactive (`active = false`), THE SYSTEM SHALL display a distinct "Unavailable" ("Satışta Değil" / "Unavailable") indicator and disable purchase controls.
- **FR-025**: WHEN a product is active and in stock, THE SYSTEM SHALL provide an accessible quantity selector defaulting to `1` with decrement (`-`) and increment (`+`) buttons bounded to `[1, min(10, availableQuantity)]` and a localized maximum-quantity hint; WHEN stock is 0, the product is inactive, or the user is an Administrator, THE SYSTEM SHALL disable the quantity selector.
- **FR-026**: WHEN an authenticated Customer clicks "Add to Cart" for an active in-stock product, THE SYSTEM SHALL submit the product identifier and selected quantity to the cart service and display a localized success notification upon completion.
- **FR-027**: WHILE an add-to-cart submission is in flight, THE SYSTEM SHALL prevent duplicate/re-entrant submissions, disable the "Add to Cart" button with visible pending feedback, keep the mutating request running to completion without aborting, and release the lock once settled.
- **FR-028**: IF an add-to-cart submission fails (insufficient stock, cart quantity limit exceeded, authorization failure, missing product, server error, or network error), THEN THE SYSTEM SHALL display a localized error notification and re-enable the action.
- **FR-029**: WHEN an unauthenticated visitor clicks "Add to Cart" on an in-stock product, THE SYSTEM SHALL display a localized informational notification and redirect to the login page while preserving the product detail path as the post-login return destination.
- **FR-030**: WHEN an authenticated Administrator views the product detail page, THE SYSTEM SHALL disable the quantity selector and "Add to Cart" button and display a concise localized note explaining that cart actions are restricted to customer accounts.

#### Localization, Accessibility & Responsiveness (Cross-Cutting)

- **FR-031**: WHILE rendering any catalog, filter, pagination, or product detail view, THE SYSTEM SHALL present all visible text, validation errors, notifications, and assistive labels (`aria-label`) in complete parity across both Turkish and English, using a single centralized locale-aware currency formatter for every price displayed.
- **FR-032**: WHILE rendering catalog and product detail views across mobile, tablet, and desktop viewports, THE SYSTEM SHALL maintain responsive layouts without horizontal overflow, use semantic HTML landmarks and heading hierarchy with unique form control identifiers, support full keyboard operation with visible focus indicators, and hide purely decorative icons from assistive technologies.

### Key Entities

- **Catalog Product View**: Storefront representation of a product displaying identifier, name, optional description, formatted price and currency, optional image, localized category label, active status, and available stock quantity (driving the card-level "Out of Stock" badge).
- **Category Filter Item**: Storefront representation of a selectable category with identifier, original name, localized display name, and selection state.
- **Active Filter State**: URL-persisted catalog discovery criteria comprising optional search keyword (`q`), selected category identifiers (`categories`), optional minimum and/or maximum price bounds (`min`, `max`), and current page number (`page`).
- **Product Stock View**: Real-time availability state for a product detail page comprising available quantity, reserved quantity, and derived availability state (`In Stock`, `Low Stock`, `Out of Stock`, or `Unavailable` when `active = false`).
- **Cart Addition Request**: Customer purchase intent captured from the product detail page consisting solely of a product identifier and bounded integer quantity (`1` to `10`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Shoppers can browse the catalog, combine search, multi-category, and price filters, navigate pages, open a product detail page, return to their exact catalog state, and add an in-stock product to their cart in under 60 seconds with zero unguided dead ends.
- **SC-002**: 100% of asynchronous storefront views (catalog listing, search/filtering, category loading, product detail loading, and add-to-cart submission) render explicit, mutually exclusive loading, empty/not-found, error (with recovery/retry), and success states.
- **SC-003**: 100% of visible UI copy, stock/unavailable indicators, validation errors, notifications, currency formatting, and assistive `aria-label` strings render accurately in both Turkish (`tr`) and English (`en`) with zero untranslated strings.
- **SC-004**: 100% of catalog, filter drawer, pagination, and product detail interactions are fully operable via keyboard alone and render cleanly across mobile (375px), tablet (768px), and desktop (1280px+) viewports with zero horizontal overflow, keeping the mobile drawer open whenever price validation fails.
- **SC-005**: 0% of rapid repeated clicks or `Enter` key repeats on "Add to Cart" result in duplicate submissions; 100% of guest attempts redirect to login with return-path preservation, 100% of Administrator views keep purchase controls visibly disabled with an explanatory note, and 100% of malformed URL filter/page inputs sanitize cleanly without crashing.

## Assumptions

- **Approved Feature 2.5 Decisions Preserved**: All five previously approved product-detail and add-to-cart decisions remain locked and are reflected in this specification: (1) guest add-to-cart displays an info toast and redirects to login preserving the product detail return path, (2) Administrators see disabled purchase controls with a concise explanatory note while the backend enforces Customer-only cart access, (3) add-to-cart submits only product identifier and quantity (`1..10`) with server-authoritative pricing/stock/cumulative-limit checks, (4) missing stock records gracefully resolve to `0` available quantity ("Out of Stock") and inactive products render distinctly as "Unavailable" ("Satışta Değil") with disabled controls, and (5) automated client unit/component testing (Vitest + React Testing Library) verifies critical catalog and detail behaviors.
- **Page Size Default**: The storefront catalog displays 12 products per page to align evenly across 1-column (mobile), 2-column (tablet), and 3-column (desktop) responsive grids.
- **Supported Locales & Currencies**: Turkish (`tr`, default fallback) and English (`en`) are the supported storefront languages; product prices format using the backend-provided ISO currency code with Turkish Lira (`TRY`) as the fallback.
- **Sorting Scope**: User-selectable sorting controls are deferred to a future phase; Phase 2 renders products in deterministic newest-first order.
- **Cart Viewing & Checkout Out of Scope**: Viewing the full shopping cart page, editing/removing existing cart items, and proceeding through checkout are covered in subsequent phases (Phase 3+).

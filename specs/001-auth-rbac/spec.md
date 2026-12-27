# Feature Specification: Foundation, Authentication, Role-Gated Navigation & Storefront Shell (Client)

**Feature Branch**: `001-auth-rbac`

**Created**: 2026-12-07

**Status**: Approved

**Input**: Phase 1 storefront shell, bilingual localization (`tr`/`en`), registration and sign-in journeys, persistent session restoration with transparent credential refresh and sign-out, authenticated profile view, and role-gated navigation and route protection (`Guest`, `CUSTOMER`, `ADMIN`) for the TechCart storefront client.

## Clarifications

### Session 2026-12-07

- Q: Should password complexity rules, email normalization, and sign-in validation be enforced consistently across backend and storefront? → A: Enforce full parity across backend and storefront: passwords must be `6–72` characters containing at least 1 uppercase letter, 1 digit, and 1 special character; email addresses are trimmed and lowercased during both registration and sign-in; and the storefront sign-in form validates email and password locally with localized feedback before submission.
- Q: Should personal shopping workflows (cart, personal orders, saved addresses) be restricted strictly to `CUSTOMER`, or also accessible to `ADMIN`? → A: Restrict personal shopping workflows (cart, personal orders, and saved addresses) strictly to `CUSTOMER` on both backend and storefront (redirecting `ADMIN` users to the product catalog with an access-denied notice), while keeping administrative management workflows (administrative orders, payments, categories, stock, and user management) strictly `ADMIN`-only.
- Q: Should administrators be blocked from deactivating themselves or the last active administrator, and can deactivated emails be reused? → A: Block both administrator self-deactivation and deactivation of the last remaining active administrator with a conflict error; keep deactivated account emails permanently reserved (non-reusable). Future extensibility note: if KVKK/GDPR right-to-be-forgotten is needed in the future, this can be extended via email anonymization or a partial unique index (`WHERE deleted = false`).
- Q: How should the storefront handle session verification failures caused by transient connectivity or server errors versus confirmed authentication failures? → A: Force sign-out only on confirmed authentication failure (failed session refresh or deactivated/unauthenticated user); on transient network or `5xx` server errors during current-user verification, preserve the local session and display a localized retryable error state.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New Shopper Registration Journey (Priority: P1)

A guest opens the registration screen, enters their first name, last name, email address, and password while seeing live password-strength checklist feedback and an optional password visibility toggle, corrects any inline localized validation errors, and submits the form to create an account and proceed to sign-in.

**Why this priority**: Enabling self-service onboarding with clear, immediate feedback is essential for converting guests into registered shoppers.

**Independent Test**: Can be fully tested by visiting the registration screen, submitting empty and invalid values to confirm inline localized error feedback and live password rule indicators, submitting valid registration inputs to confirm single-submission locking and redirection to the sign-in screen with a registration confirmation banner, and verifying duplicate-email conflict messaging.

**Acceptance Scenarios**:

1. **Given** a guest on the registration screen, **When** the guest enters a password, **Then** the interface updates a live checklist showing which password rules (`6–72` characters, uppercase letter, digit, and special character) are satisfied and allows toggling password visibility with an accessible label.
2. **Given** a guest submits the registration form with missing first name, missing last name, invalid email format, or a password failing any rule (including exceeding 72 characters), **Then** the system prevents submission, displays localized inline error messages associated with each invalid field, and clears an individual field's error as soon as the user edits that field.
3. **Given** a guest submits valid registration details, **When** account creation succeeds, **Then** the system disables the submit control while in flight and redirects the user to the sign-in screen displaying a localized registration success banner.
4. **Given** a guest submits an email address that is already registered, **When** the backend rejects the request with a conflict error, **Then** the system displays a localized notification stating the email is already registered and re-enables the form for correction.

---

### User Story 2 - User Sign-In & Intended-Destination Redirect (Priority: P1)

A returning shopper or administrator signs in from the dedicated authentication screen using their email and password. Upon success, the user is taken straight back to the protected page they originally tried to visit (or the product catalog by default), while failed attempts surface clear localized errors without losing user context.

**Why this priority**: Reliable, low-friction sign-in is required for returning users to resume shopping or perform store administration.

**Independent Test**: Can be fully tested by signing in directly (landing on the product catalog), signing in after being redirected from a protected destination (returning to that exact in-app path), testing invalid credentials and network errors (confirming localized error feedback and button unlock), and confirming already-signed-in users are redirected away from authentication screens.

**Acceptance Scenarios**:

1. **Given** a guest on the sign-in screen who navigated directly to sign-in, **When** the guest submits valid credentials, **Then** the system locks the submit button while in flight, establishes the authenticated session, and redirects to the product catalog.
2. **Given** a guest who was redirected to sign-in after attempting to open a protected in-app page (such as profile or orders), **When** the guest signs in successfully, **Then** the system redirects directly to that originally requested in-app destination.
3. **Given** a guest who submits empty fields or a malformed email address on the sign-in screen, **When** the guest submits the form, **Then** the system prevents the network request, displays localized inline field validation errors, and clears each field error upon user input.
4. **Given** a guest who submits incorrect credentials, **When** authentication fails, **Then** the system displays a localized invalid-credentials error notification and re-enables the sign-in form.
5. **Given** a user who is already authenticated with a verified session, **When** the user navigates to the sign-in or registration screen, **Then** the system redirects them away to the product catalog (or safe intended in-app destination).

---

### User Story 3 - Session Restoration, Automatic Refresh & Explicit Sign-Out (Priority: P1)

An authenticated user remains signed in across browser reloads, experiences seamless background renewal when their short-lived access credential expires mid-session, receives a clear localized expiration notice if their session can no longer be renewed, and can sign out cleanly from the header navigation.

**Why this priority**: Uninterrupted sessions prevent lost shopping progress, while predictable expiry handling and clean sign-out protect shared devices and user trust.

**Independent Test**: Can be fully tested by reloading the page while signed in (confirming profile restoration without re-login), triggering one or more concurrent requests after access credential expiration (confirming a single transparent refresh and automatic retry), simulating refresh failure (confirming local session cleanup and localized session-expired notice), and clicking sign-out (confirming session termination and redirect to the product catalog).

**Acceptance Scenarios**:

1. **Given** a returning user with an existing active session who reloads the browser, **When** the application initializes, **Then** the system verifies the session with the server while displaying a loading status on protected routes and restores the user's identity and role once verified.
2. **Given** an authenticated user whose short-lived access credential has expired while their refresh session remains valid, **When** one or more protected requests fail as unauthorized, **Then** the system performs a single coalesced session refresh, updates the active credential, and transparently replays all queued requests without interrupting the user.
3. **Given** an authenticated user whose refresh session has expired, been revoked, or belongs to a deactivated account, **When** silent session refresh or identity verification fails with a confirmed authentication error, **Then** the system clears local session state, notifies the user with a localized session-expired message, and treats the user as a guest.
4. **Given** an authenticated user whose initial or background session verification fails due to a transient network outage or `5xx` server error, **When** the failure is detected, **Then** the system preserves the local session and renders a localized retryable error state rather than forcing sign-out.
5. **Given** an authenticated user viewing the storefront, **When** the user selects Sign Out from the navigation bar (desktop or mobile menu), **Then** the system terminates the session on the backend on a best-effort basis, clears local session state, closes any open mobile menu, and navigates to the product catalog.

---

### User Story 4 - Authenticated Account Profile View (Priority: P2)

A signed-in user opens their account profile page from the header avatar to view their account summary (display name, avatar initial, and email address) and jump directly to their role-appropriate workspace shortcuts.

**Why this priority**: The profile page provides an immediate personal anchor confirming signed-in identity and organizing account or administrative shortcuts in one place.

**Independent Test**: Can be fully tested by signing in as a `CUSTOMER` and opening the profile page (seeing personal identity details and links to Cart, My Orders, and Addresses), then repeating as an `ADMIN` (seeing personal identity details and links to administrative management sections).

**Acceptance Scenarios**:

1. **Given** an authenticated `CUSTOMER` on the storefront, **When** the customer clicks their header profile avatar, **Then** the system opens the profile page displaying their avatar initial, display name, email address, and customer quick links (Cart, My Orders, Addresses).
2. **Given** an authenticated `ADMIN` on the storefront, **When** the administrator opens the profile page, **Then** the system displays their avatar initial, display name, email address, and administrator quick links (Categories, Orders, Payments, Stock, and Users).
3. **Given** an unauthenticated guest navigating directly to the profile page, **Then** the system redirects the guest to the sign-in screen and preserves profile as the post-login destination.

---

### User Story 5 - Role-Gated Navigation & Route Protection (Priority: P1)

The storefront shell and route guards enforce distinct navigation menus and page access rules for three personas—Guest, `CUSTOMER`, and `ADMIN`—so users only see and enter areas matching their permissions.

**Why this priority**: Consistent role-aware navigation prevents user confusion and provides the structural skeleton onto which all subsequent customer and admin modules are mounted.

**Independent Test**: Can be fully tested by inspecting visible navigation items and attempting direct URL navigation to public, customer, and admin routes under Guest, `CUSTOMER`, and `ADMIN` sessions across both desktop and mobile viewports.

**Acceptance Scenarios**:

1. **Given** an unauthenticated guest, **When** the guest views the storefront header, **Then** the header displays the brand link, Products navigation link, language switcher, and Sign In button, and hides authenticated menus, profile avatar, and Sign Out.
2. **Given** an authenticated `CUSTOMER`, **When** the customer views the storefront header, **Then** the header displays Products, Cart, and My Orders links alongside the language switcher, profile avatar, display name, and Sign Out action.
3. **Given** an authenticated `ADMIN`, **When** the administrator views the storefront header, **Then** the header displays Products, Categories, Orders, Payments, Stock, and Users links alongside the language switcher, profile avatar, display name, and Sign Out action.
4. **Given** an authenticated `CUSTOMER` who navigates directly to an administrator-only route (Categories, Admin Orders, Admin Payments, Stock, or Users), **When** the route guard evaluates permissions, **Then** the system blocks rendering of the protected screen, displays a localized access-denied notification, and redirects the user to the product catalog.
5. **Given** an authenticated `ADMIN` who navigates directly to a customer-only shopping route (Cart, My Orders, or Saved Addresses), **When** the route guard evaluates permissions, **Then** the system blocks rendering of the protected screen, displays a localized access-denied notification, and redirects the user to the product catalog.
6. **Given** an authenticated user whose session verification is still in progress on a protected route, **When** the page loads, **Then** the system displays an accessible full-screen loading status instead of flashing either the protected page or the sign-in screen.

---

### User Story 6 - Bilingual Localization & Responsive Application Shell (Priority: P2)

Every user can switch the interface between Turkish (default fallback) and English at any time from both the main storefront header and the focused authentication layout, with all labels, navigation links, validation errors, notifications, and responsive layouts adapting seamlessly across mobile, tablet, and desktop screens.

**Why this priority**: Bilingual parity and responsive accessibility are baseline storefront standards that affect every user journey from onboarding onward.

**Independent Test**: Can be fully tested by toggling between `TR` and `EN` on the storefront header and on the sign-in/registration screens, verifying every visible string and error message translates with zero missing keys, and checking keyboard navigation and mobile drawer behavior at narrow and wide viewports.

**Acceptance Scenarios**:

1. **Given** a user on either a storefront page or an authentication screen (sign-in or registration), **When** the user toggles the language switcher between `TR` and `EN`, **Then** all visible page text, navigation items, button labels, placeholders, validation rules, and subsequent error notifications update immediately to the selected language, and the active language button indicates its pressed state.
2. **Given** a user navigating between public catalog/account routes and authentication routes (sign-in or registration), **When** an authentication route is active, **Then** the main storefront navigation bar is hidden and replaced by the focused centered authentication shell with a floating language switcher.
3. **Given** an authenticated user on a mobile viewport, **When** the user activates the mobile menu toggle button, **Then** a responsive drawer opens listing the user's role-appropriate navigation links, account identity, and Sign Out button, and closes automatically when a link or Sign Out is selected.
4. **Given** a user navigating to any unknown route path, **When** the route is resolved, **Then** the system redirects cleanly to the product catalog.

---

### Edge Cases

- What happens if navigation state passes an external or protocol-relative URL (such as `//evil.example` or `https://evil.example`) as the post-login redirect destination? The system ignores unsafe targets and redirects to the product catalog instead.
- What happens when a user submits the sign-in form with empty fields or an invalid email address? The sign-in form validates trimmed email format and required password on the client before any network request, displaying localized inline errors that clear upon edit.
- What happens when a user reloads the page during a temporary network outage or backend `5xx` error while verifying their existing session? The client preserves the local session and displays a localized retryable error state instead of forcing sign-out.
- What happens if an authenticated `ADMIN` manually enters a customer shopping route (`/cart`, `/orders`, or `/addresses`) in the browser address bar? The route guard restricts those routes strictly to `CUSTOMER`, blocks rendering, shows a localized access-denied notice, and redirects the `ADMIN` to `/products`.
- What happens when a user double-clicks the Sign In or Register button or presses Enter repeatedly while a request is in flight? Both the UI button state and submit handler prevent duplicate concurrent submissions until the request settles.
- What happens if a `CUSTOMER` or `ADMIN` has an access credential present while their user profile has not yet resolved on a role-restricted route? The route guard MUST NOT render role-restricted content until the user's role is confirmed.
- What happens if a user on `/login` or `/register` wants to return to browsing public products? A clear navigation path back to the public catalog should remain available without requiring browser history navigation.
- What happens when a browser reports an unsupported locale (for example `de` or `fr`)? The application falls back cleanly to Turkish (`tr`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: WHEN a guest opens the registration screen, THE SYSTEM SHALL present input fields for first name, last name, email address, and password (with show/hide toggle), a live checklist of password requirements, a submit action, and a link to the sign-in screen.
- **FR-002**: WHEN a guest submits the registration form, THE SYSTEM SHALL validate first name, last name, trimmed and lowercased email format, and password rules in full parity with the backend (`6–72` characters, at least 1 uppercase letter, 1 digit, and 1 special character) on the client before sending any network request, and SHALL render localized inline error messages linked to each invalid field.
- **FR-003**: WHEN a user edits a registration or sign-in field that currently shows a validation error, THE SYSTEM SHALL clear that field's inline error immediately.
- **FR-004**: WHEN a valid registration submission is in progress, THE SYSTEM SHALL disable the submit control, display pending feedback, and ignore re-entrant submissions until the request completes.
- **FR-005**: WHEN registration succeeds, THE SYSTEM SHALL combine the trimmed first and last names as the registered display name, submit the trimmed and lowercased email address, and redirect the user to the sign-in screen with a localized registration success banner; IF registration fails due to an already-registered email (including permanently reserved emails from deactivated accounts), THEN THE SYSTEM SHALL display a localized conflict error notification.
- **FR-006**: WHEN a guest opens the sign-in screen, THE SYSTEM SHALL present email and password inputs, a submit action, a link to the registration screen, and (when arriving from successful registration) a localized confirmation banner that dismisses upon submission.
- **FR-007**: WHEN a user submits the sign-in form, THE SYSTEM SHALL validate trimmed email format and required password on the client with localized inline field errors before sending any network request; WHEN valid, THE SYSTEM SHALL disable the submit control, prevent duplicate in-flight submissions until the request settles, submit the trimmed and lowercased email address, and redirect on success only to a validated relative in-app path (defaulting to the product catalog when absent or unsafe).
- **FR-008**: IF sign-in fails due to invalid credentials, network failure, or server failure, THEN THE SYSTEM SHALL display a localized user-facing error notification via centralized error mapping without leaving the form stuck in a loading state.
- **FR-009**: WHILE a user has a confirmed active authenticated session, IF the user navigates to the sign-in or registration screen, THEN THE SYSTEM SHALL redirect them away to their safe intended in-app destination or the product catalog.
- **FR-010**: WHEN the application initializes with an existing stored session, THE SYSTEM SHALL verify the session against the server and restore the user's current profile and role while exposing an explicit loading state until verification completes.
- **FR-011**: WHEN any authenticated request (other than sign-in or refresh itself) fails as unauthorized due to an expired access credential, THE SYSTEM SHALL automatically invoke session refresh once, queue any concurrent unauthorized requests behind that single refresh attempt, update the active credential upon success, and transparently retry all queued requests at most once.
- **FR-012**: IF automatic session refresh fails, THEN THE SYSTEM SHALL reject queued requests, clear local session state, and display a localized session-expired notification without issuing redundant sign-out calls.
- **FR-013**: IF initial or background session verification fails due to a confirmed authentication error (failed refresh, unauthorized credential, or deactivated user), THEN THE SYSTEM SHALL clear local session state and treat the user as a guest; IF verification fails due to a transient network outage or `5xx` server error, THEN THE SYSTEM SHALL preserve the local session and render a localized retryable error state without forcing sign-out.
- **FR-014**: WHEN an authenticated user activates Sign Out, THE SYSTEM SHALL immediately invalidate local session state (or lock the control until completion), invoke backend sign-out on a best-effort basis so the server revokes the refresh session and clears the session cookie, close any open mobile menu, and redirect to the product catalog.
- **FR-015**: WHEN an authenticated user opens the profile screen, THE SYSTEM SHALL display their avatar initial, display name, email address, and role-appropriate shortcut links, and SHALL explicitly handle loading and error states if profile data is unavailable.
- **FR-016**: WHILE displaying storefront navigation, THE SYSTEM SHALL render distinct navigation sets per persona: Guests see Products and Sign In; `CUSTOMER` users see Products, Cart, My Orders, Profile avatar, and Sign Out; `ADMIN` users see Products, Categories, Orders, Payments, Stock, Users, Profile avatar, and Sign Out.
- **FR-017**: WHILE a protected route is verifying session state, THE SYSTEM SHALL render an accessible loading status indicator and SHALL NOT render protected page content prematurely.
- **FR-018**: IF an unauthenticated guest attempts to access any protected route, THEN THE SYSTEM SHALL redirect the guest to the sign-in screen while preserving the requested in-app path for post-login redirection.
- **FR-019**: IF an authenticated user attempts to access a route outside their permitted role set—specifically `CUSTOMER` attempting `ADMIN`-only routes (`/categories`, `/admin/orders`, `/admin/payments`, `/stocks`, `/users`) or `ADMIN` attempting `CUSTOMER`-only shopping routes (`/cart`, `/orders`, `/addresses`)—or before their role is confirmed on a role-restricted route, THEN THE SYSTEM SHALL fail closed without rendering restricted content, display a localized access-denied notification (once the unauthorized role is confirmed), and redirect to the product catalog.
- **FR-020**: WHILE the user is on authentication routes (sign-in or registration), THE SYSTEM SHALL render the focused authentication shell without the main storefront header; WHILE on all other routes, THE SYSTEM SHALL render the sticky storefront navigation bar.
- **FR-021**: WHEN any user selects `TR` or `EN` in the language switcher, THE SYSTEM SHALL switch all visible interface copy, validation messages, accessibility labels, and notifications to the selected language with full bilingual parity, defaulting to Turkish (`tr`) when no supported language is detected.
- **FR-022**: WHILE rendering on mobile, tablet, or desktop viewports, THE SYSTEM SHALL keep navigation, authentication forms, and profile layouts responsive without horizontal overflow, provide a keyboard-accessible mobile navigation drawer for authenticated users, and ensure every interactive control (including icon-only buttons and avatar links) has an accessible localized label and visible focus indicator.
- **FR-023**: WHEN any backend or network error occurs across authentication or profile flows, THE SYSTEM SHALL normalize the error into a categorized application error and map it to a localized user-facing message rather than displaying raw technical or untranslated messages.

### Key Entities

- **Authenticated User Profile**: Client representation of the signed-in account containing numeric identifier, email address, full display name, and role (`CUSTOMER` or `ADMIN`).
- **Session State**: Centralized authentication state tracking whether an access credential is active, the resolved user profile, verification loading state, and convenience role flags.
- **Navigation Menu Set**: Role-derived list of labeled destinations presented in the header bar, mobile menu drawer, and profile shortcuts for Guest, `CUSTOMER`, and `ADMIN` personas.
- **Form Validation Error Map**: Per-field localized inline error messages associated programmatically with form controls and cleared upon user input.
- **Normalized Application Error**: Categorized error representation (validation/bad request, unauthorized, forbidden, not found, conflict, server error, network error, unknown) mapped to localized user-facing copy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: New shoppers can complete registration with valid inputs and reach the sign-in screen in under 1 minute, with 100% of invalid field submissions caught immediately with localized inline feedback before a network round-trip.
- **SC-002**: 100% of returning users redirected from a protected in-app route land back on their originally requested destination immediately after signing in, while 100% of unsafe external redirect attempts default safely to the product catalog.
- **SC-003**: When an access credential expires mid-session, 100% of concurrent in-flight requests coalesce behind a single silent refresh attempt and complete transparently without forcing the user to sign in again (provided the refresh session is valid).
- **SC-004**: 100% of direct navigation attempts to role-restricted routes by unauthenticated guests or unauthorized roles are blocked prior to displaying restricted content, with clear redirection and localized feedback.
- **SC-005**: 100% of visible authentication, navigation, profile, error, and accessibility labels maintain complete parity between Turkish (`tr`) and English (`en`) with zero untranslated or fallback raw technical messages shown to users.
- **SC-006**: All authentication, navigation, and profile screens remain fully operable via keyboard and free of horizontal overflow across mobile (375px), tablet (768px), and desktop (1280px+) viewports.

## Assumptions

- Turkish (`tr`) is the default fallback language when the browser's preferred language is neither Turkish nor English.
- In Phase 1 (`001-auth-rbac`), non-catalog authenticated routes other than Profile (`/cart`, `/orders`, `/addresses`, `/categories`, `/stocks`, `/users`, `/admin/orders`, `/admin/payments`) intentionally display localized "coming soon" placeholders to establish and verify role-gated navigation and route protection prior to later feature phases.
- Client-side route protection and role-gated menus improve user experience and prevent accidental navigation, while authoritative authorization is always enforced by the backend.
- All authentication and session network requests pass through the centralized client transport with credentialed cookie support enabled for session refresh and sign-out.
- **Future Compliance Extensibility (KVKK/GDPR)**: Deactivated user emails remain permanently reserved by the backend; if KVKK/GDPR right-to-be-forgotten erasure is needed in the future, this can be extended on the backend via email anonymization or a partial unique index (`WHERE deleted = false`) without altering client registration error mapping.
- Password reset, account editing, email verification, and multi-factor authentication are out of scope for Phase 1 (`001-auth-rbac`).

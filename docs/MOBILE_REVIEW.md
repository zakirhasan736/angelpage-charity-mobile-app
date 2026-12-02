# Mobile experience review

## Redesign v2 (2026-12-02)

A full visual and interaction redesign on the same React Native codebase and the same backend routes. No backend, website or admin route changes.

**Design system.** New tokens in `src/theme.ts` (brand `#611192`, canvas `#F8F6F9`), Poppins for UI text and Lustria for display headings (bundled and linked with `react-native-asset`). One shared kit in `src/components/ui.tsx`: header, buttons, fields, chips, segmented controls, bottom sheets, list groups, stat cards, skeletons, a global toast, sticky bottom bars and a floating tab bar with a raised Sell button.

**Screens redesigned.** Home (guest hero carousel / member impact card), Shop with sort and filter sheets, Categories, Product (full-bleed gallery, photo viewer, impact split, seller card, reviews with eligibility, related items, sticky buy bar), Basket, Checkout (saved addresses, step indicator, order-confirmed screen), Search (recent, suggestions, photo search sheet), Saved, Notifications (grouped, delete, mark all read), Charity directory/profile/storefront, Appeals & events, Event detail with poll results, 3-step Donate and Donation confirmed (receipt), Journal and article view, How it works, About, FAQ, Contact, Legal, Menu, Sign in / Register / Verify email / Two-step sign-in / Reset password, Account hub (role-aware sections), Account sections, Order detail (progress, label, shipping, delivery confirmation, dispute), Messages and Chat (bubbles, typing indicator, attachments), 3-step Sell wizard, Admin console, Stories and Story composer.

**Newly wired backend features.** Analytics by week/month/year (`/dashboard/overview?period=`), earnings panel, two-step sign-in setup and management (`/auth/mfa*`), sign out other devices, profile photo upload, social posting (`/social/*`), my stories, review eligibility, related products, donation receipt, guest-order claim after sign-in, notification delete, MFA resend and recovery codes.

**Fixed.** Sold and Bought always looked empty because the app read `orders`/`sold`; the API returns `soldItems` and `purchaseItems`.

**Known limits.** Delivery is still "arranged by seller" (`shipmentCost: 0`), because a carrier quote needs the seller's postcode. Native iOS/Android builds were not run in this environment; TypeScript, lint, Jest and both JS bundles pass.

---

Reviewed against these repository revisions on 2026-11-28:

- Mobile: `28d8ee8c50244a6697236ca7155b4b079bad112b`
- Website: `5a0a2ad6ec638e70b20882b582413a129e44d3d7`
- Backend: `135749a1f119cb473f1699796d8012a1327b9f65`

This change improves the existing React Native app. It does not replace the backend, modify the website, merge to main, or deploy an app-store release. It is **not a claim of complete website feature parity or device certification**.

## Screen and flow coverage

| Area | Mobile implementation in this change | Remaining coverage |
| --- | --- | --- |
| Home | Prominent search, pull-to-refresh, retry, expandable long introduction, existing live departments and community sections | Device layout review, reduced-motion carousel behaviour |
| Navigation | Back button on secondary pages, labelled Sell tab, 44-point controls, hidden tabs during focused flows, more website deep links | Test universal links on signed iOS/Android builds |
| Login / registration / email verification / MFA | Better input handling, password visibility, validation, admin login selection, selling intent retained through verification/MFA | Social sign-in and security-settings/MFA enrolment are not added |
| Password reset | Existing native request/reset flow benefits from shared input improvements | Reset link and email deliverability need device/account QA |
| Shop / categories / search | Debounced search, query parameter updates, sorting of returned selection, retry, refresh | Main shop still renders the returned selection in a ScrollView; large catalogs need server pagination and virtualised lists |
| Product | Multiple photos, save/unsave, share, basket feedback, review validation, existing seller messaging and affiliate handoff | Stock races remain server-authoritative; native product video playback not added |
| Basket | Accessible quantity controls, stock limit check, API failure feedback, browse action when empty | Signed-in/local basket reconciliation across devices needs broader integration work |
| Checkout | Item summary, validation, correct Google Pay currency for selected country, busy guard, confirmation retry without a second payment during the mounted session, dedicated success state | Carrier quote selection, pickup fulfilment, persisted pending checkout recovery and native wallet device tests remain outstanding. Existing zero shipment-cost submission is unchanged; do not treat it as a complete shipping solution |
| Saved | Items and charities, guest sign-in action, loading/error/retry states, refresh on return | Device QA of server toggle responses |
| Charity directory / profile / shop | Search button, paginated directory, explicit unavailable-store state, store loading/empty/error distinctions | Save-charity button still acts as a toggle without displaying initial saved status |
| Events | Date, fundraising progress, conditional donation CTA, live-session link, polls and vote feedback | Voting deduplication across devices is a backend concern; rich attendance/ticket flows from website are not implemented |
| Donation | Amount/name/email validation and disabled completed state | Live Stripe confirmation/receipt and payment recovery require account/device testing |
| Journal / About / How it works / FAQ / Contact / legal | Retryable journal pages, expandable FAQs, contact validation/busy states, full-policy links | Journal HTML is shown as plain text; full legal policies open the website |
| Reels / story composer | Loading/empty/error states, open-media action, sign-in gate, disable upload with no media | Media opens externally; native video/audio playback and social-provider imports remain outstanding |
| Account overview / earnings | Actual backend seller/buyer and earnings response shapes displayed as stat cards | Rich period charts and exports not ported |
| Profile / addresses | Native profile/password editing and address add/edit/remove; charity-owner profile uses `/charity/profile` | Profile/banner image editing and full MFA/security settings remain outstanding; owner profile endpoints do not resolve staff IDs |
| Listings | Edit title/price/description; archive/relist confirmation; numbered sell steps, validation, charity search/paging, removable photos | CSV/bulk listing flow, all product metadata, photo replacement and social cross-posting are not ported |
| Partner feeds / charity store sync | Connect generic feed, test and sync; charity manual/Shopify/WooCommerce settings, secret-preserving edits | Advanced field mapping, all provider options and full product-feed editing remain outstanding |
| Charity team | List/create staff or manager, activate/deactivate with confirmation | Granular permission editing and password reset for existing members remain outstanding |
| Payouts | Invoke existing onboarding route and open Stripe-hosted setup; display returned enabled/review status | Bank onboarding intentionally remains Stripe-hosted; verify signed return links and backend payment configuration |
| Charity community | Native event/journal create/edit and status display | Cover upload, full allocations/poll authoring and all content metadata remain outstanding |
| Messages | Message identity deduplication, incoming/outgoing alignment, send validation/busy state, resolve deep-link recipient from conversation | Historical message pagination, private attachment storage, typing/read indicators and keyboard layout need further work. Existing attachments use the community gallery upload route, not private messaging storage |
| Notifications | Guest gate, loading/error/retry, explicit mark-all-read action | Push delivery needs configured APNs/FCM and device QA |
| Admin | Fail-closed permission-based queues, listing/review moderation, promotions, orders/disputes/escrow actions, event/journal publication, finance summary, failed payments, team/audit read views | Full user administration, team editing, charity imports, complete finance/payout approval and social-posting administration are not fully ported |

## Validation

- TypeScript: `./node_modules/.bin/tsc --noEmit`.
- ESLint errors: `npm run lint -- --quiet`.
- Jest: `npm test -- --runInBand` — fourteen tests, including guest saved screen, destructive deletion confirmation, charity profile routing, permission failure, limited admin access, request races/retry, payment-confirmation retry, payment currencies, cancellation and payment-sheet initialisation failure.
- Metro production JavaScript bundles: Android and iOS. These are JavaScript checks, **not** native APK/IPA compilation.
- Read-only production API checks returned HTTP 200 for health, categories, products, charities, events, blog and gallery. Only response shapes/counts were inspected; no production users, orders, messages, listings or payments were created or altered.
- Authenticated API mutations were checked against backend source and mocked interaction tests, not performed with live accounts.

## Before release

1. Set the deployment `.env` from `env/production.env` with the intended Stripe publishable key and app key. Do not commit real keys. The committed template leaves both blank.
2. Install native dependencies using the existing project instructions. Run real Android and iOS builds, including camera/microphone/media permissions, keyboard avoidance, screen-reader labels, large text, smallest supported screens and safe areas.
3. Test guest, shopper, charity owner, charity staff and each scoped admin role with test accounts. Verify server permission enforcement; UI visibility is not an authorisation boundary.
4. Resolve shipping-rate/pickup parity before enabling production checkout for those fulfilment modes. Test Stripe in test mode, including cancellation, failed payment, slow confirmation, app restart and wallets.
5. Complete the remaining parity items in the table before describing the app as containing every website feature.

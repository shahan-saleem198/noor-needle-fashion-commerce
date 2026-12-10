# Development roadmap

This roadmap reflects checked-in local code and migration files. It does not assert hosted migration status. No hosted migration was executed as part of this implementation.

## Foundation and tenancy

Migrations 0001–0003 define profiles, tenants, memberships, authentication helpers, role checks, and core RLS. The Next.js app contains sign-in, signup, onboarding, workspace dashboards, team management, and server-side tenant membership checks.

## Catalog and public storefront

Local migration 0006 defines tenant-scoped products, collections, their relationship table, product image metadata, public active-store resolution, and RLS. Product and collection dashboard pages use the authenticated tenant context and existing RBAC checks.

Public routes are implemented at `/store/[slug]`, `/store/[slug]/collections/[collectionSlug]`, and `/store/[slug]/products/[productSlug]`. They resolve active stores through `get_public_store_by_slug(text)` and query active catalog records with explicit tenant filters. Search and collection filtering operate on fetched active records. Product photos use merchant-provided HTTPS URLs; missing images show a neutral placeholder. Image upload and managed Storage are not part of this phase.

Migrations 0004 and 0005 remain drafts for store settings/branding and Storage policies. The storefront does not require them. Do not apply them as a side effect of deploying 0006 or 0007.

## Cart, checkout, and order management

Local migration 0007 defines tenant-scoped cart and order tables. The storefront supports add-to-cart, quantity updates, removal, cart totals, customer details, and order confirmation/details. Cart sessions use server-generated HttpOnly cookies; SQL stores token digests. Checkout input is validated server-side. The database order RPC re-fetches prices and stock, locks product rows, computes totals, records order snapshots, decrements inventory atomically, and uses a tenant-scoped idempotency key.

Merchant order routes list orders, show customer/delivery information and item snapshots, and permit authorized owner, admin, merchandiser, and support roles to update status. Order creation starts in `awaiting_payment` with `not_configured` payment status. No payment provider is configured, so online payment remains unavailable and orders are never marked paid by the current application. Shipping and tax calculations are also unconfigured.

The migration and application code are local only. Before deploying, reconcile the hosted schema and migration ledger, then prepare an approved migration directory that cannot apply drafts 0004 or 0005. Do not use `supabase db push` until that procedure is reviewed and approved.

## Verification and release

Run type checking, lint, unit tests, and a production build before release. These checks do not deploy migrations. Hosted migration status must be verified separately before any database change.

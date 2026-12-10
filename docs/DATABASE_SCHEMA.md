# Database schema and migration map

This document describes checked-in local migrations. It does not assert that any migration has been applied to hosted Supabase. Verify the hosted migration ledger and schema separately before deployment.

## Local migration chain

| Version | Local file | Contents | Status |
|---|---|---|---|
| 0001 | `0001_core_profiles_and_auth.sql` | Profiles, auth-user provisioning, `set_updated_at()`, and profile-admin protection. | Foundation |
| 0002 | `0002_tenants_and_memberships.sql` | Tenants, memberships, role checks, owner safeguards, and tenant-creation RPC. | Foundation |
| 0003 | `0003_core_tenancy_rls.sql` | Membership/admin helper functions and RLS for profiles, tenants, and memberships. | Foundation |
| 0004 | `0004_store_settings_and_branding.sql` | Supported countries, store settings, theme draft fields, status protections, and onboarding RPCs. | Draft; do not apply without separate approval |
| 0005 | `0005_branding_storage_bucket_and_rls.sql` | Branding buckets, path authorization, and Storage policies. | Draft; do not apply without separate approval |
| 0006 | `0006_product_catalog.sql` | Products, collections, product-collection links, public tenant resolver, product image metadata, and catalog RLS. | Catalog and storefront dependency; deployment requires separate approval |
| 0007 | `0007_store_orders_and_carts.sql` | Tenant-scoped carts and orders, order-item snapshots, RLS, session-bound public RPCs, atomic inventory decrement, and merchant status RPC. | Phase 3 local implementation; not deployed |

Migrations 0006 and 0007 depend on foundation objects in 0001–0003. Migration 0006 does not reference draft objects in 0004 or 0005. Migration 0007 depends on 0006 products and the tenant/RBAC helpers. A normal ordered migration push may process pending 0004 and 0005 first; do not use it until the deployment directory and hosted migration history have been reconciled under separate approval.

## Catalog tables in 0006

`products` stores tenant ID, name, slug, description, price, optional compare-at price, SKU, status, inventory quantity, and timestamps. Slug and SKU are unique per tenant. Prices and inventory are constrained to nonnegative values.

`collections` stores tenant ID, name, slug, description, status, and timestamps. Collection slugs are unique per tenant.

`product_collections` uses composite foreign keys to products and collections. Both parent references include `tenant_id`, preventing cross-tenant links at the database level.

`product_images` stores merchant-provided HTTPS image URLs, alt text, and sort order. Its composite foreign key binds each image row to a product in the same tenant. Uploads and Storage integration are not included in this migration.

All catalog tables enable RLS. Migration 0006 revokes table privileges from `PUBLIC`, `anon`, and `authenticated` before granting anon reads and role-specific authenticated access. Public reads are limited to active products and collections in active tenants. Merchant access remains tenant-scoped, with catalog writes limited by the existing role policy. The `get_public_store_by_slug(text)` security-definer RPC returns only the active store's ID, slug, name, and currency.

## Commerce tables in 0007

`store_carts` and `store_cart_items` persist carts under a tenant and a SHA-256 digest of a random session token. Cart item foreign keys include the tenant ID. Direct table access is revoked; public cart operations use narrowly granted RPCs that resolve an active tenant from its slug and compare the session-token digest.

`store_orders` holds customer and delivery fields, status, payment status, currency, server-calculated subtotal and total, a unique order number, and a tenant-scoped idempotency key. `store_order_items` preserves product name, SKU, unit price, quantity, and line total at order time. Composite foreign keys keep cart and order relationships inside their tenant.

All four tables enable RLS. Direct table privileges are revoked from `PUBLIC`, `anon`, and `authenticated`; authenticated tenant roles receive only order/order-item reads permitted by tenant-membership RLS. Public checkout, customer receipt lookup, and cart changes use security-definer RPCs with explicit grants. Merchant order reads and status changes require an authenticated owner, admin, merchandiser, or support member of that tenant.

The order-creation RPC locks referenced product rows, reloads current prices and stock, checks product status and availability, calculates totals in the database, creates item snapshots, decrements inventory within the same transaction, and clears the cart. A tenant/idempotency-key unique constraint and serialized recheck protect duplicate submissions. It creates orders as `awaiting_payment` with `not_configured` payment status. It does not mark an order paid. Cancellation restores inventory transactionally.

Migration 0006 explicitly revokes table access before granting its catalog access. Migration 0007 follows the same least-privilege approach for tables and RPCs. Neither migration has been executed by this task. Hosted schema and migration history remain unverified here.

## Application boundaries

The Next.js storefront resolves a store through the active-store RPC, then filters catalog queries by tenant ID and active status. Cart and customer order access are bound to a server-generated HttpOnly session cookie. Merchant order routes use the existing authenticated tenant-context and RBAC guards, plus explicit tenant filters in service queries. No service-role client is introduced into browser code.

The payment-provider interface is present as an integration seam, but no provider is configured. Online payment is unavailable; shipping and tax calculations are also not configured. Do not present an order as paid without verified provider confirmation.

## Not included

Product variants, customer accounts, managed image uploads, AI stylist tables, shipping integrations, tax calculations, and payment processing are not implemented. Do not treat older roadmap references to these objects or to `0004_catalog_and_storage.sql` as implemented schema.

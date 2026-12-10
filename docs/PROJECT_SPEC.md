# Project Specification: Multi-Tenant AI Fashion Commerce SaaS Platform

> **Status:** Draft v1.0 (Pre-Implementation Specification)
> **Directory:** Greenfield workspace (`d:\AI PROJECT`)
> **Target Stack:** Next.js (App Router), React, TypeScript (Strict), Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, Storage), Pluggable LLM API (Tool Calling), Pluggable Payments, Vercel

---

## 1. Executive Summary

This platform is a production-oriented, multi-tenant **AI Fashion Commerce SaaS** that enables independent fashion brands, boutiques, and apparel retailers ("Tenants" / "Stores") to launch AI-assisted storefronts, manage catalogs and inventory, automate customer styling/shopping via conversational AI with structured tool calling, and process orders through replaceable commerce, storage, payment, and AI providers.

Every tenant operates inside a strictly isolated workspace identified by slug/subdomain/custom domain and enforced at the database layer via PostgreSQL Row-Level Security (RLS) as well as in application service boundaries.

---

## 2. Core Personas & Tenancy Model

### 2.1 Tenancy Hierarchy
- **Platform Operator (Super Admin):** Manages global plans, feature flags, tenant provisioning, billing health, and system telemetry.
- **Tenant / Store (`tenants`):** Represents a fashion brand or retailer. Owns catalog, storefront theme/config, AI stylist persona, orders, customers, and analytics.
- **Tenant Members (`tenant_memberships`):** Users with scoped RBAC roles inside a tenant (`owner`, `admin`, `merchandiser`, `support`). A single authenticated user can belong to multiple tenants.
- **Shopper / End-Customer (`customers`):** End users browsing a tenant's storefront, interacting with the AI stylist, managing carts/wishlists, and placing orders. Can browse anonymously (session-scoped cart/chat) or sign in via Supabase Auth scoped to storefront sessions.

---

## 3. Functional Scope

### 3.1 Multi-Tenant Storefront & Catalog
- **Tenant Resolution:** Resolve tenant via path (`/store/[slug]`), subdomain (`[slug].domain.com`), or verified custom domain (`custom_domain`) in middleware/server context.
- **Brand Customization:** Logo, palette tokens, hero banners, typography presets, announcement bar, and AI stylist persona settings.
- **Fashion Catalog Management:**
  - Products with rich apparel metadata (brand, category, gender/department, fabric/materials, care instructions, season/collection, fit profile, sustainability tags).
  - Variants (`product_variants`) with SKU, size, color (name + hex swatch), price, compare-at price, weight, barcode, and stock quantity (`inventory_items` / variant stock with optimistic reservation).
  - Multi-image gallery stored in tenant-scoped Supabase Storage paths with alt text and display ordering.
  - Collections / Lookbooks (`collections`) grouping products for editorial merchandising.

### 3.2 Conversational AI Stylist & Shopping Assistant (Tool-Calling Engine)
- **Real Functional Tool Calling:** Not a static chat wrapper. The LLM executes server-side, tenant-scoped tools validated with Zod:
  - `search_catalog`: Filter by category, size, color, price range, occasion, fabric, and keyword/semantic attributes.
  - `get_product_details`: Retrieve full variant availability, sizing/fit guidance, and stock levels.
  - `recommend_outfit`: Assemble coordinated multi-item looks (top, bottom, footwear, accessories) matching budget, occasion, weather, and available stock.
  - `get_size_recommendation`: Recommend size based on user-provided measurements/fit preference and product fit metadata.
  - `add_to_cart` / `update_cart_item` / `get_cart`: Real database/session cart mutation and inspection, returning structured UI action payloads alongside natural-language responses.
  - `lookup_order_status`: Authenticated/verified lookup of a customer's order within the active tenant.
- **Streaming + Structured Cards:** Assistant responses stream text and structured product/outfit cards rendered via reusable storefront UI components.
- **Guardrails & Cost Control:**
  - Server-side prompt assembly (brand persona + strict tenant scope; never trust client-supplied system prompts or tenant IDs).
  - Rate limiting and per-tenant token/message quotas tracked in `ai_usage_logs`.
  - Tool execution always injects `tenant_id` from verified server context—never from LLM arguments.

### 3.3 Cart, Checkout & Order Management
- **Persistent Cart (`carts`, `cart_items`):** Supports guest tokens and authenticated shoppers, enforcing active tenant boundaries and stock validation.
- **Server-Side Pricing & Checkout:** Prices, discounts, tax estimates, and shipping totals are computed exclusively on the server from database records (never trusted from client payloads).
- **Replaceable Payment Adapter:** Abstracted `PaymentProvider` interface (initial implementation: Stripe Checkout/PaymentIntents + mock/sandbox provider for local/CI testing), with idempotent webhook handling (`payment_webhook_events`).
- **Inventory Integrity:** Transactional stock decrement / reservation upon checkout confirmation to prevent overselling.
- **Order Lifecycle:** `pending_payment` -> `paid` -> `processing` -> `shipped` -> `delivered` / `cancelled` / `refunded`, with audit trail.

### 3.4 Tenant Admin Dashboard (`/dashboard/[slug]` or `/app`)
- **Overview & KPIs:** Revenue, conversion rate, top-performing SKUs, AI stylist-assisted revenue attribution, low-stock alerts.
- **Catalog & Media Manager:** CRUD for products, variants, inventory, collections, and direct signed-URL uploads to Supabase Storage.
- **Order Operations:** View orders, update fulfillment status, add tracking numbers, process refunds via payment adapter.
- **AI Stylist Studio:** Configure assistant name, tone, styling rules, featured collections, and inspect anonymized/authorized conversation logs & token usage.
- **Team & Store Settings:** Invite/manage team members (RBAC), configure domains, shipping/tax basics, and payment/webhook status.

### 3.5 Onboarding & Platform Administration
- **Self-Serve Tenant Onboarding:** Authenticated user creates a new store (slug validation, default theme, initial sample/empty workspace, automatic `owner` membership).
- **Plan & Quota Enforcement:** Tiered limits (max products, max monthly AI messages, storage quota, custom domain eligibility).

---

## 4. Non-Functional Requirements & Engineering Standards

| Category | Requirement |
| :--- | :--- |
| **Type Safety** | `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, end-to-end Zod schemas for all API/Server Action inputs and LLM tool schemas. |
| **Multi-Tenant Isolation** | Mandatory `tenant_id` on every tenant-owned table, enforced by PostgreSQL RLS policies and service-layer tenant context verification. |
| **Replaceability** | Ports-and-adapters (interfaces) for `AIProvider`, `PaymentProvider`, `StorageProvider`, and `EmailProvider`. |
| **Security** | Zero private API keys in `NEXT_PUBLIC_*`; CSP & security headers; server-side validation; signed storage access where private; webhook signature verification. |
| **Testing** | Unit tests (Vitest) for domain logic, pricing, validation, AI tool handlers, and adapter contracts; integration/RLS tests for tenant isolation; E2E tests (Playwright) for critical flows. |
| **Deployment** | Stateless Next.js App Router deployment on Vercel; Supabase managed Postgres/Auth/Storage; SQL migrations versioned in `/supabase/migrations`. |

---

## 5. Out of Scope for Phase 1 (Future Extensions)
- Native iOS/Android mobile apps (responsive PWA-ready web first).
- Automated 3D virtual try-on rendering / AR mesh generation (can be added later via `AIProvider` media extensions).
- Multi-warehouse ERP real-time EDI sync (initial release uses single-store inventory with clean inventory ledger hooks for future multi-location support).
- Marketplace cross-tenant search (stores remain strictly siloed per brand).

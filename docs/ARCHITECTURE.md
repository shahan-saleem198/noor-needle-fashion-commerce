# Technical Architecture

## 1. Architectural Principles

1. **Modular Domain-Driven Separation:**
   - **Presentation Layer (`src/app`, `src/components`)**: React Server Components (RSC), Client Components (`"use client"` only where interactivity is required), Tailwind CSS + shadcn/ui primitives. No direct SQL or raw provider SDK calls in UI components.
   - **API / Transport Layer (`src/app/api`, Server Actions)**: Input parsing (Zod), session & tenant context extraction, rate limiting, HTTP status/error normalization. Delegates immediately to Application Services.
   - **Application / Service Layer (`src/services`)**: Pure business workflows (`CatalogService`, `CartService`, `CheckoutService`, `StylistService`, `TenantService`, `OrderService`). Enforces authorization, tenant scoping, and transaction boundaries.
   - **Domain & Validation Layer (`src/domain`)**: Core TypeScript types, invariants (money calculations in integer minor units/cents, stock reservation rules), and Zod schemas shared across API routes and AI tools.
   - **Infrastructure / Adapter Layer (`src/lib`, `src/providers`)**: Concrete implementations of replaceable ports (`AIProvider`, `PaymentProvider`, `StorageProvider`) and Supabase client factories.

2. **Strict Frontend / Backend Separation:**
   - All privileged keys (`SUPABASE_SERVICE_ROLE_KEY`, `LLM_API_KEY`, `STRIPE_SECRET_KEY`, etc.) reside exclusively in server-only modules (`import "server-only"`).
   - Client components communicate only via typed Server Actions or versioned Route Handlers (`/api/v1/...`).

3. **Replaceable Provider Architecture (Ports & Adapters):**
   - **AI (`src/providers/ai/`)**: `AIProvider` interface supports `generateToolStream(...)` and `generateStructured(...)`. Initial adapter: OpenAI/Anthropic/Gemini compatible tool-calling adapter; swap via factory without touching `StylistService`.
   - **Payments (`src/providers/payments/`)**: `PaymentProvider` interface supports `createCheckoutSession`, `refundPayment`, and `verifyAndParseWebhook`. Initial adapters: `StripePaymentProvider` + `MockPaymentProvider` (sandbox/CI).
   - **Storage (`src/providers/storage/`)**: `StorageProvider` interface supports `createSignedUploadUrl`, `getPublicOrSignedUrl`, `deleteObject`. Initial adapter: `SupabaseStorageProvider`.

---

## 2. System Topology

```
[ Browser / Storefront & Admin UI ]
        │  HTTPS (Cookies / Session JWT + Tenant Host/Slug)
        ▼
[ Next.js Edge Middleware (src/middleware.ts) ]
   ├── Refresh Supabase Auth Session
   ├── Resolve Tenant Identifier (Subdomain / Custom Domain / Path)
   └── Forward normalized x-tenant-slug / x-tenant-host headers (never trust client spoofed headers!)
        │
        ▼
[ Next.js App Router (RSC + Route Handlers + Server Actions) ]
   ├── Storefront Routes: /store/[slug]/*  (or rewritten from subdomain/custom domain)
   ├── Tenant Dashboard:  /dashboard/[slug]/*
   ├── Platform Admin:    /admin/*
   └── Versioned APIs:    /api/v1/* (AI Chat Stream, Webhooks, Uploads, Checkout)
        │
        ▼
[ Application Services + TenantContext Guard ]
   ├── CatalogService   ├── CartService      ├── CheckoutService
   ├── OrderService     ├── StylistService   ├── TenantService
        │
   ┌────┴─────────────────────────┬────────────────────────┐
   ▼                              ▼                        ▼
[ Supabase ]               [ AIProvider ]          [ PaymentProvider ]
 - PostgreSQL + RLS         - Tool-calling LLM      - Stripe / Sandbox
 - Auth (JWT)               - Validated Tool Exec   - Webhook Verification
 - Storage (Tenant Paths)
```

> **Security Note on Middleware Headers:** Middleware strips any inbound `x-tenant-*` headers from untrusted clients before setting resolved tenant identifiers, and server services always re-verify tenant existence and user permissions against the database.

---

## 3. Proposed Folder Structure

```text
d:\AI PROJECT\
├── docs/
│   ├── PROJECT_SPEC.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── SECURITY.md
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 0001_core_profiles_and_auth.sql         # Milestone 1
│   │   ├── 0002_tenants_and_memberships.sql        # Milestone 1
│   │   ├── 0003_core_tenancy_rls.sql               # Milestone 1
│   │   ├── 0004_catalog_and_storage.sql            # Milestone 2
│   │   ├── 0005_customers_and_carts.sql            # Milestone 3
│   │   ├── 0006_store_settings_orders_payments.sql # Milestone 4
│   │   ├── 0007_inventory_and_order_rpcs.sql       # Milestone 4
│   │   └── 0008_ai_stylist_and_usage.sql           # Milestone 5
│   └── seed.sql
├── src/
│   ├── middleware.ts
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                         # SaaS marketing / landing / store switcher
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   └── auth/callback/route.ts
│   │   ├── onboarding/page.tsx              # Create new tenant store
│   │   ├── (dashboard)/
│   │   │   └── dashboard/[slug]/
│   │   │       ├── layout.tsx               # Tenant RBAC guard + sidebar shell
│   │   │       ├── page.tsx                 # Store analytics overview
│   │   │       ├── products/                # Catalog & variants CRUD
│   │   │       ├── collections/             # Lookbooks & collections
│   │   │       ├── orders/                  # Fulfillment & refunds
│   │   │       ├── stylist/                 # AI persona, prompt rules & logs
│   │   │       └── settings/                # Theme, domains, team, billing
│   │   ├── (storefront)/
│   │   │   └── store/[slug]/
│   │   │       ├── layout.tsx               # Tenant branding provider + cart/chat shell
│   │   │       ├── page.tsx                 # Editorial storefront home
│   │   │       ├── catalog/page.tsx         # Filterable product grid
│   │   │       ├── products/[productSlug]/page.tsx
│   │   │       ├── collections/[collectionSlug]/page.tsx
│   │   │       ├── cart/page.tsx
│   │   │       ├── checkout/                # Checkout + success/cancel routes
│   │   │       └── account/orders/page.tsx  # Shopper order history
│   │   └── api/
│   │       ├── health/route.ts
│   │       └── v1/
│   │           ├── ai/stylist/route.ts      # Streaming AI stylist endpoint
│   │           ├── cart/route.ts
│   │           ├── checkout/route.ts
│   │           ├── uploads/sign/route.ts    # Signed storage upload URLs
│   │           └── webhooks/payments/route.ts
│   ├── components/
│   │   ├── ui/                              # Reusable shadcn/ui primitives
│   │   ├── shared/                          # PriceDisplay, ImageWithFallback, EmptyState, DataTable
│   │   ├── storefront/                      # ProductCard, VariantSelector, CartDrawer, StylistWidget
│   │   └── dashboard/                       # ProductForm, OrderStatusBadge, AnalyticsCards
│   ├── domain/
│   │   ├── common/                          # Money, Pagination, Result, AppError
│   │   ├── tenant/                          # Tenant types, RBAC permissions matrix, schemas
│   │   ├── catalog/                         # Product, Variant, Collection schemas & fit logic
│   │   ├── commerce/                        # Cart, PricingEngine, Order state machine
│   │   └── ai/                              # Tool definitions, StylistContext, OutputCards
│   ├── services/
│   │   ├── tenant.service.ts
│   │   ├── catalog.service.ts
│   │   ├── media.service.ts
│   │   ├── cart.service.ts
│   │   ├── checkout.service.ts
│   │   ├── order.service.ts
│   │   └── stylist.service.ts
│   ├── providers/
│   │   ├── ai/
│   │   │   ├── ai-provider.interface.ts
│   │   │   ├── openai-compatible.provider.ts
│   │   │   ├── mock-ai.provider.ts
│   │   │   └── index.ts
│   │   ├── payments/
│   │   │   ├── payment-provider.interface.ts
│   │   │   ├── stripe.provider.ts
│   │   │   ├── mock-payment.provider.ts
│   │   │   └── index.ts
│   │   └── storage/
│   │       ├── storage-provider.interface.ts
│   │       ├── supabase-storage.provider.ts
│   │       └── index.ts
│   └── lib/
│       ├── env.ts                           # Server & public Zod-validated env config
│       ├── supabase/
│       │   ├── client.ts                    # Browser client (anon key only)
│       │   ├── server.ts                    # Cookie-aware RSC/Route client
│       │   ├── admin.ts                     # server-only service-role client (strictly restricted)
│       │   └── middleware.ts                # Session refresh helper
│       ├── auth/
│       │   └── tenant-context.ts            # Resolves & authorizes TenantContext
│       ├── rate-limit.ts
│       └── logger.ts                        # Structured JSON logging with PII redaction
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── next.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── vitest.config.ts
└── playwright.config.ts
```

---

## 4. AI Stylist & Tool-Calling Architecture

### 4.1 Execution Flow
1. Shopper sends a message (`conversationId`, `message`, optional `guestCartToken`) to `POST /api/v1/ai/stylist`.
2. Route handler verifies:
   - Active tenant resolution (from verified route/host context).
   - Rate limit & tenant monthly AI quota.
   - Input schema validation (Zod: message length cap, valid UUIDs).
3. `StylistService` loads:
   - Tenant's `ai_stylist_configs` (persona, tone, styling guidelines).
   - Recent conversation messages from `ai_messages` (scoped to `tenant_id` and session/user).
   - Current cart summary via `CartService`.
4. `StylistService` constructs a **trusted server-side system prompt** (preventing prompt injection from tenant/user fields via structured delimiters) and invokes `AIProvider.generateToolStream(...)` with registered tool schemas.
5. When the LLM emits a tool call (`search_catalog`, `recommend_outfit`, `get_size_recommendation`, `add_to_cart`, `lookup_order_status`):
   - Arguments are validated against strict Zod schemas.
   - `tenantId`, `userId`, and `sessionId` are injected from verified server context (never accepted from model output).
   - The corresponding domain service executes under tenant isolation.
   - Tool results are fed back to the LLM (bounded max tool-call loop iterations, e.g., max 5 steps) and simultaneously emitted as typed UI stream events (`product_cards`, `outfit_bundle`, `cart_updated`) so the storefront renders interactive cards immediately.
6. Assistant response, tool calls, and token usage are persisted to `ai_messages` and `ai_usage_logs`.

---

## 5. Authentication & Session Strategy

1. **Identity Provider:** Supabase Auth (Email/Password, Magic Link, OAuth providers like Google).
2. **Cookie-Based SSR Sessions (`@supabase/ssr`):**
   - `src/middleware.ts` refreshes auth cookies on every request and passes authenticated user context to Server Components and API Route Handlers.
   - No JWTs stored in `localStorage`.
3. **Authorization Layers:**
   - **Layer 1 — Authentication:** `requireAuthenticatedUser()` verifies `supabase.auth.getUser()` (always validates token with Supabase Auth server rather than trusting unverified `getSession()` claims).
   - **Layer 2 — Tenant Membership & RBAC:** `requireTenantRole(tenantId, allowedRoles)` queries `tenant_memberships` for `(tenant_id, user_id)` and checks role hierarchy (`owner > admin > merchandiser > support`).
   - **Layer 3 — Shopper Guest Sessions:** Anonymous storefront visitors receive an HttpOnly, SameSite=Lax signed cookie (`shopper_session_id`) scoped to `(tenant_id, token)` for carts and AI stylist conversations. Upon login, guest cart/conversation can be merged safely into the authenticated customer record within the same tenant.
   - **Layer 4 — Database RLS:** Even if application code has a bug, PostgreSQL RLS policies block cross-tenant reads/writes on user-scoped queries.

---

## 6. Environment Variable Requirements

All environment variables will be validated at startup/access using Zod in `src/lib/env.ts` (split into `publicEnv` and `serverEnv` guarded by `server-only`).

### 6.1 Public Variables (Safe for Client Bundle)
| Variable | Purpose |
| :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Canonical SaaS base URL (e.g., `https://app.example.com`) |
| `NEXT_PUBLIC_ROOT_DOMAIN` | Root domain for tenant subdomains (e.g., `example.com`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anonymous key (governed by RLS) |
| `NEXT_PUBLIC_PAYMENT_PROVIDER` | Active client-facing payment mode (`stripe` \| `mock`) |

### 6.2 Private Server-Only Variables (NEVER `NEXT_PUBLIC_*`)
| Variable | Purpose |
| :--- | :--- |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged Supabase key used **only** for verified webhooks, tenant bootstrap, and cron/admin tasks |
| `AI_PROVIDER` | Active AI adapter (`openai` \| `gemini` \| `anthropic` \| `mock`) |
| `AI_API_KEY` | Private LLM API key |
| `AI_MODEL` | Default model identifier for stylist tool calling |
| `PAYMENT_PROVIDER` | Active server payment adapter (`stripe` \| `mock`) |
| `STRIPE_SECRET_KEY` | Stripe secret key (if `PAYMENT_PROVIDER=stripe`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret for signature verification |
| `SESSION_SIGNING_SECRET` | HMAC secret (32+ bytes) for signing guest shopper session cookies |
| `UPSTASH_REDIS_REST_URL` *(optional)* | Distributed rate limiting on Vercel Edge/Serverless |
| `UPSTASH_REDIS_REST_TOKEN` *(optional)* | Token for Upstash Redis rate limiter |

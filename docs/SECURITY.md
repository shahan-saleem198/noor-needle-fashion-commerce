# Multi-Tenant Security & Isolation Strategy

## 1. Threat Model & Core Guarantees

In a multi-tenant SaaS, the highest-severity failure mode is **Cross-Tenant Data Leakage or Mutation** (Tenant A viewing or modifying Tenant B's products, orders, customer PII, storage objects, or AI chat history). This platform enforces **Defense-in-Depth** across five layers:

1. **Network & Middleware Boundary** (`src/middleware.ts`)
2. **Application Service Authorization** (`TenantContext` + RBAC)
3. **Database Row-Level Security (RLS)** & **Composite Tenant Foreign Keys**
4. **Storage Bucket Path Isolation**
5. **AI Tool-Calling Context Injection & Prompt Guardrails**

---

## 2. Database Row-Level Security (RLS) Design

RLS is **enabled and forced** (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) on every table in the `public` schema.

### 2.1 Helper SQL Functions & Hardened `SECURITY DEFINER` Rules
- Every `SECURITY DEFINER` function MUST declare `SET search_path = public` (or `pg_catalog, public`) and MUST explicitly revoke default execution privileges from `PUBLIC` and `anon`:
  - `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon;`
  - `GRANT EXECUTE ON FUNCTION ... TO authenticated;` (except trigger-only functions such as `handle_new_user()` and `protect_last_tenant_owner()` which have no `authenticated` `EXECUTE` grant needed).

```sql
-- Returns true if the current authenticated user holds any (or specific) role in tenant
CREATE OR REPLACE FUNCTION public.is_tenant_member(p_tenant_id uuid, p_roles text[] DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    WHERE tm.tenant_id = p_tenant_id
      AND tm.user_id = auth.uid()
      AND (p_roles IS NULL OR tm.role = ANY(p_roles))
  );
$$;

REVOKE ALL ON FUNCTION public.is_tenant_member(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_tenant_member(uuid, text[]) TO authenticated;
```

### 2.1.1 Database-Level Invariants (Anti-Escalation & Last-Owner Protection)
1. **Last-Owner Concurrency Safeguard:** A `BEFORE UPDATE OR DELETE` trigger (`protect_last_tenant_owner()`) acquires a per-tenant transaction advisory lock (`pg_advisory_xact_lock(hashtext(OLD.tenant_id::text))`) and verifies that if an `owner` row is being deleted or demoted to a non-`owner` role, at least one other `owner` remains for that `tenant_id` (unless the parent `tenants` row itself is being deleted via cascade).
2. **`is_platform_admin` Immutability:** On `profiles`, both `REVOKE UPDATE (is_platform_admin) ON public.profiles FROM authenticated, anon;` (with explicit column grants) AND a `BEFORE UPDATE` trigger (`protect_profile_admin_flag()`) reject any attempt by non-service/non-postgres roles to alter `is_platform_admin`.
3. **Admin vs. Owner Boundaries:** RLS policies and `TenantService` strictly forbid `admin` members from inserting, updating, or deleting `owner` memberships—only an existing `owner` can manage `owner` assignments.
4. **Server-Side Tenant Context Verification:** Middleware strips any client-supplied `x-tenant-*` headers; route handlers and Server Components always verify tenant existence and active membership against PostgreSQL (`requireTenantRole()`) rather than trusting client-supplied `tenant_id`, `slug`, or headers.

### 2.2 Policy Matrix by Table Class

| Table Group | Public / Anonymous Storefront Access | Authenticated Shopper Access | Tenant Member (Dashboard) Access | Service Role |
| :--- | :--- | :--- | :--- | :--- |
| `tenants`, `store_settings`, `ai_stylist_configs` | Read public branding fields for `status = 'active'` | Read active store | Read; Update restricted to `owner`/`admin` | Full (migrations/webhooks) |
| `products`, `product_variants`, `product_images`, `collections` | Read only where `product.status = 'active'` and tenant is `active` | Read active catalog | Full CRUD for `owner`, `admin`, `merchandiser` | Full |
| `customers`, `orders`, `order_items` | **None** (Zero anonymous read) | Read own rows (`auth_user_id = auth.uid()` AND matching `tenant_id`) | Read for all roles; update fulfillment for `owner`/`admin`/`support` | Full (checkout & webhooks) |
| `carts`, `cart_items`, `ai_conversations`, `ai_messages` | **No direct anon table access**; accessed via server API validating signed HttpOnly guest cookie | Read/Write own `customer_id` within `tenant_id` | Read anonymized/authorized logs (`owner`/`admin`/`support`) | Full (server-managed guest sessions) |
| `tenant_memberships` | **None** | **None** | Read own tenant team; mutate restricted to `owner`/`admin` (cannot elevate above own role) | Full |

> **Important:** `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS and is **strictly forbidden** in browser bundles, client components, and standard catalog/dashboard queries. Dashboard queries use the user's cookie-bound Supabase server client so PostgreSQL RLS acts as a hard backstop. Service-role usage is restricted to:
> 1. Verified payment webhooks (`POST /api/v1/webhooks/payments`)
> 2. Guest-session cart/chat operations after verifying HMAC-signed HttpOnly cookies and explicit `tenant_id` filters
> 3. Atomic tenant bootstrap / checkout RPCs

---

## 3. Role-Based Access Control (RBAC) Matrix

| Capability | `owner` | `admin` | `merchandiser` | `support` |
| :--- | :---: | :---: | :---: | :---: |
| Billing, Plan, Delete Tenant | Yes | No | No | No |
| Manage Team & Roles | Yes | Yes (non-owners) | No | No |
| Store Theme, Domains, AI Config | Yes | Yes | No | No |
| Products, Variants, Collections, Media | Yes | Yes | Yes | Read-only |
| View Orders & Update Fulfillment | Yes | Yes | Read-only | Yes |
| Issue Refunds | Yes | Yes | No | No |
| View AI Conversations & Analytics | Yes | Yes | Analytics only | Conversations |

---

## 4. Supabase Storage Isolation

- **Bucket Structure:**
  - `tenant-public-media` (public read via CDN, **write restricted**):
    - Object path convention: `tenants/{tenant_id}/products/{product_id}/{uuid}.{ext}`
    - Storage RLS `INSERT`/`UPDATE`/`DELETE` policy checks: `(storage.foldername(name))[1] = 'tenants'` AND `public.is_tenant_member(((storage.foldername(name))[2])::uuid, ARRAY['owner','admin','merchandiser'])`.
- **Upload Validation:**
  - Server generates signed upload URL (`POST /api/v1/uploads/sign`) after verifying tenant membership, MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/avif`), and max file size (e.g., 5 MB).
  - Never accept arbitrary SVG uploads from untrusted users (XSS risk) or store executable files.

---

## 5. AI Tool-Calling Security

1. **Trusted Context Injection:**
   - Tool schemas exposed to the LLM **never** include `tenantId`, `customerId`, or `userId` parameters. Even if a prompt-injection attack tries to pass another store's ID, the server discards unknown arguments and injects `ctx.tenantId` directly from the verified route context.
2. **Data Minimization:**
   - Order lookup tool (`lookup_order_status`) requires verified shopper authentication or matching signed guest session/order verification—never exposes other customers' orders or PII.
3. **Output Sanitization & Bounds:**
   - Max message length (e.g., 2,000 chars), max conversation history window (e.g., last 20 messages), max tool-call loop steps (`5`), and per-IP + per-tenant rate limiting.
   - AI-generated markdown rendered in the UI uses safe rendering (no raw `dangerouslySetInnerHTML`).

---

## 6. Checkout, Payments & Webhook Integrity

1. **Server-Computed Totals:** Client never submits item prices, tax, or totals. `CheckoutService` reads `product_variants.price_cents` and `store_settings` directly from PostgreSQL inside a transaction.
2. **Webhook Signature Verification:** `POST /api/v1/webhooks/payments` reads the raw request body (`request.text()`), verifies cryptographic signature via `PaymentProvider.verifyAndParseWebhook(rawBody, signatureHeader)`, and inserts `provider_event_id` into `payment_webhook_events` to guarantee idempotency.
3. **Secret Hygiene:**
   - CI check / lint rule banning `process.env.SUPABASE_SERVICE_ROLE_KEY`, `AI_API_KEY`, or `STRIPE_SECRET_KEY` inside any file without `import "server-only"`.
   - `.env.local` gitignored; `.env.example` committed with placeholder names only.
4. **HTTP Security Headers (`next.config.ts`):**
   - `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (or CSP `frame-ancestors`), and strict `Content-Security-Policy`.

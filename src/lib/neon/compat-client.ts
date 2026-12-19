import "server-only";
import { neon } from "@neondatabase/serverless";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  getNeonDatabaseUrl,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "@/lib/neon/config";
import {
  generateSessionToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "@/lib/neon/crypto";

const ALLOWED_TABLES = new Set([
  "profiles",
  "tenants",
  "tenant_memberships",
  "store_settings",
  "supported_countries",
  "products",
  "collections",
  "product_collections",
  "product_images",
  "store_carts",
  "store_cart_items",
  "store_orders",
  "store_order_items",
]);

const IDENT_RE = /^[a-z_][a-z0-9_]*$/i;

function assertTable(table: string): string {
  if (!ALLOWED_TABLES.has(table)) {
    throw new Error(`Disallowed table identifier: ${table}`);
  }
  return table;
}

function assertIdent(col: string): string {
  if (!IDENT_RE.test(col)) {
    throw new Error(`Invalid SQL identifier: ${col}`);
  }
  return col;
}

type QueryError = { message: string; code?: string } | null;

type QueryResult<T = unknown> = {
  data: T;
  error: QueryError;
  count: number | null;
};

interface FilterClause {
  sql: (addParam: (value: unknown) => string) => string;
}

interface OrderSpec {
  column: string;
  ascending: boolean;
}

export interface CookieAdapter {
  get(name: string): string | undefined;
  set(name: string, value: string, options: {
    httpOnly: boolean;
    sameSite: "lax";
    secure: boolean;
    path: string;
    maxAge: number;
  }): void;
  delete(name: string): void;
}

function mapPgError(err: unknown): { message: string; code?: string } {
  if (err && typeof err === "object") {
    const rec = err as { message?: unknown; code?: unknown };
    return {
      message: typeof rec.message === "string" ? rec.message : "Database error",
      code: typeof rec.code === "string" ? rec.code : undefined,
    };
  }
  return { message: "Database error" };
}

function normalizeUser(row: {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  updated_at: string;
}): User {
  return {
    id: row.id,
    aud: "authenticated",
    role: "authenticated",
    email: row.email,
    email_confirmed_at: row.created_at,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: row.full_name ?? "" },
    identities: [],
    created_at: row.created_at,
    updated_at: row.updated_at,
  } as User;
}

function parseOrFilter(expr: string): FilterClause[] {
  const parts = expr.split(",").map((p) => p.trim()).filter(Boolean);
  const subClauses: string[] = [];
  const values: unknown[] = [];

  for (const part of parts) {
    const dot1 = part.indexOf(".");
    if (dot1 < 0) continue;
    const col = part.slice(0, dot1);
    const rest = part.slice(dot1 + 1);
    const dot2 = rest.indexOf(".");
    if (dot2 < 0) continue;
    const op = rest.slice(0, dot2);
    const rawVal = rest.slice(dot2 + 1);
    if (!IDENT_RE.test(col)) continue;

    if (op === "ilike" || op === "like") {
      const kw = op === "ilike" ? "ILIKE" : "LIKE";
      const valIndex = values.length;
      values.push(rawVal);
      subClauses.push(`"${col}" ${kw} __PH_${valIndex}__`);
    } else if (op === "eq") {
      const valIndex = values.length;
      values.push(rawVal);
      subClauses.push(`"${col}" = __PH_${valIndex}__`);
    }
  }

  if (subClauses.length === 0) return [];
  return [
    {
      sql: (addParam) => {
        const placeholders = values.map((v) => addParam(v));
        const combined = subClauses.map((clause) =>
          clause.replace(/__PH_(\d+)__/g, (_m, i) => placeholders[Number(i)] ?? "$1"),
        );
        return `(${combined.join(" OR ")})`;
      },
    },
  ];
}

function parseSelectAndEmbeds(
  table: string,
  selectStr: string,
): {
  baseCols: string;
  embedTenant: boolean;
  embedProfile: boolean;
  profileCols: string[];
} {
  let embedTenant = false;
  let embedProfile = false;
  let profileCols: string[] = ["id", "email", "full_name", "avatar_url"];

  let cleaned = selectStr.trim();
  if (table === "tenant_memberships") {
    const tenantEmbedRe = /,?\s*tenant:tenants\(([^)]*)\)/g;
    if (tenantEmbedRe.test(cleaned)) {
      embedTenant = true;
      cleaned = cleaned.replace(tenantEmbedRe, "");
    }
    const profileEmbedRe = /,?\s*profile:profiles(?:![a-z0-9_]+)?\(([^)]*)\)/i;
    const pMatch = profileEmbedRe.exec(cleaned);
    if (pMatch) {
      embedProfile = true;
      const inner = (pMatch[1] ?? "").trim();
      if (inner && inner !== "*") {
        profileCols = inner
          .split(",")
          .map((c) => c.trim())
          .filter((c) => IDENT_RE.test(c));
      }
      cleaned = cleaned.replace(profileEmbedRe, "");
    }
  }

  cleaned = cleaned.replace(/^\s*,\s*|\s*,\s*$/g, "").trim();
  if (!cleaned || cleaned === "*") {
    return { baseCols: "*", embedTenant, embedProfile, profileCols };
  }

  const cols = cleaned
    .split(",")
    .map((c) => c.trim())
    .filter((c) => IDENT_RE.test(c))
    .map((c) => `"${c}"`);

  return {
    baseCols: cols.length > 0 ? cols.join(", ") : "*",
    embedTenant,
    embedProfile,
    profileCols,
  };
}

type SqlExecFn = (text: string, values?: unknown[]) => Promise<Record<string, unknown>[]>;

class NeonQueryBuilder implements PromiseLike<QueryResult> {
  private readonly table: string;
  private readonly sqlExec: SqlExecFn;
  private readonly getActorUserId: () => Promise<string | null>;
  private readonly isAdmin: boolean;

  private mode: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private selectExpr = "*";
  private wantCount = false;
  private headOnly = false;
  private wantSingle = false;
  private wantMaybeSingle = false;
  private filters: FilterClause[] = [];
  private orders: OrderSpec[] = [];
  private limitVal: number | null = null;
  private offsetVal: number | null = null;
  private payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
  private onConflictCols: string[] = [];

  constructor(
    sqlExec: SqlExecFn,
    table: string,
    getActorUserId: () => Promise<string | null>,
    isAdmin: boolean,
  ) {
    this.sqlExec = sqlExec;
    this.table = assertTable(table);
    this.getActorUserId = getActorUserId;
    this.isAdmin = isAdmin;
  }

  select(columns = "*", options?: { count?: "exact"; head?: boolean }): this {
    if (this.mode !== "insert" && this.mode !== "update" && this.mode !== "upsert" && this.mode !== "delete") {
      this.mode = "select";
    }
    this.selectExpr = columns;
    if (options?.count === "exact") this.wantCount = true;
    if (options?.head) this.headOnly = true;
    return this;
  }

  insert(values: Record<string, unknown> | Record<string, unknown>[]): this {
    this.mode = "insert";
    this.payload = values;
    return this;
  }

  update(values: Record<string, unknown>): this {
    this.mode = "update";
    this.payload = values;
    return this;
  }

  upsert(values: Record<string, unknown> | Record<string, unknown>[], options?: { onConflict?: string }): this {
    this.mode = "upsert";
    this.payload = values;
    if (options?.onConflict) {
      this.onConflictCols = options.onConflict
        .split(",")
        .map((c) => c.trim())
        .filter((c) => IDENT_RE.test(c));
    }
    return this;
  }

  delete(): this {
    this.mode = "delete";
    return this;
  }

  eq(col: string, val: unknown): this {
    assertIdent(col);
    this.filters.push({
      sql: (addParam) => `"${col}" = ${addParam(val)}`,
    });
    return this;
  }

  neq(col: string, val: unknown): this {
    assertIdent(col);
    this.filters.push({
      sql: (addParam) => `"${col}" <> ${addParam(val)}`,
    });
    return this;
  }

  gt(col: string, val: unknown): this {
    assertIdent(col);
    this.filters.push({
      sql: (addParam) => `"${col}" > ${addParam(val)}`,
    });
    return this;
  }

  gte(col: string, val: unknown): this {
    assertIdent(col);
    this.filters.push({
      sql: (addParam) => `"${col}" >= ${addParam(val)}`,
    });
    return this;
  }

  lt(col: string, val: unknown): this {
    assertIdent(col);
    this.filters.push({
      sql: (addParam) => `"${col}" < ${addParam(val)}`,
    });
    return this;
  }

  lte(col: string, val: unknown): this {
    assertIdent(col);
    this.filters.push({
      sql: (addParam) => `"${col}" <= ${addParam(val)}`,
    });
    return this;
  }

  is(col: string, val: null | boolean): this {
    assertIdent(col);
    this.filters.push({
      sql: () =>
        val === null ? `"${col}" IS NULL` : `"${col}" IS ${val ? "TRUE" : "FALSE"}`,
    });
    return this;
  }

  ilike(col: string, val: string): this {
    assertIdent(col);
    this.filters.push({
      sql: (addParam) => `"${col}" ILIKE ${addParam(val)}`,
    });
    return this;
  }

  in(col: string, vals: readonly unknown[]): this {
    assertIdent(col);
    if (vals.length === 0) {
      this.filters.push({ sql: () => "FALSE" });
      return this;
    }
    this.filters.push({
      sql: (addParam) => `"${col}" IN (${vals.map((v) => addParam(v)).join(", ")})`,
    });
    return this;
  }

  or(expr: string): this {
    this.filters.push(...parseOrFilter(expr));
    return this;
  }

  order(column: string, options?: { ascending?: boolean }): this {
    assertIdent(column);
    this.orders.push({ column, ascending: options?.ascending !== false });
    return this;
  }

  range(from: number, to: number): this {
    this.offsetVal = Math.max(0, Math.trunc(from));
    this.limitVal = Math.max(0, Math.trunc(to - from + 1));
    return this;
  }

  limit(n: number): this {
    this.limitVal = Math.max(0, Math.trunc(n));
    return this;
  }

  single(): this {
    this.wantSingle = true;
    return this;
  }

  maybeSingle(): this {
    this.wantMaybeSingle = true;
    return this;
  }

  private async buildWhere(params: unknown[]): Promise<string> {
    const clauses: string[] = [];
    const addParam = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };

    // Enforce multi-tenant scoping on authenticated non-admin queries for tenant_memberships list
    if (this.table === "tenant_memberships" && !this.isAdmin && this.mode === "select") {
      const dummySql = this.filters.map((f) => f.sql(() => "$?")).join(" ");
      const hasTenantFilter = dummySql.includes('"tenant_id"');
      const hasUserFilter = dummySql.includes('"user_id"');
      if (!hasTenantFilter && !hasUserFilter) {
        const actorUserId = await this.getActorUserId();
        if (actorUserId) {
          clauses.push(`"user_id" = ${addParam(actorUserId)}`);
        } else {
          clauses.push("FALSE");
        }
      }
    }

    for (const f of this.filters) {
      clauses.push(f.sql(addParam));
    }

    return clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
  }

  private async run(): Promise<QueryResult> {
    try {
      const sqlExec = this.sqlExec;

      if (this.mode === "select") {
        const parsed = parseSelectAndEmbeds(this.table, this.selectExpr);
        const params: unknown[] = [];
        const whereSql = await this.buildWhere(params);

        let totalCount: number | null = null;
        if (this.wantCount) {
          const countRows = await sqlExec(
            `SELECT count(*)::int AS cnt FROM public."${this.table}"${whereSql}`,
            params,
          );
          totalCount = Number(countRows[0]?.cnt ?? 0);
          if (this.headOnly) {
            return { data: null, error: null, count: totalCount };
          }
        }

        const orderSql =
          this.orders.length > 0
            ? ` ORDER BY ${this.orders.map((o) => `"${o.column}" ${o.ascending ? "ASC" : "DESC"}`).join(", ")}`
            : "";
        const limitSql = this.limitVal !== null ? ` LIMIT ${this.limitVal}` : "";
        const offsetSql = this.offsetVal !== null ? ` OFFSET ${this.offsetVal}` : "";

        const baseSelectCols =
          parsed.embedTenant && parsed.baseCols !== "*" && !parsed.baseCols.includes('"tenant_id"')
            ? `${parsed.baseCols}, "tenant_id"`
            : parsed.embedProfile && parsed.baseCols !== "*" && !parsed.baseCols.includes('"user_id"')
              ? `${parsed.baseCols}, "user_id"`
              : parsed.baseCols;

        const rows = await sqlExec(
          `SELECT ${baseSelectCols} FROM public."${this.table}"${whereSql}${orderSql}${limitSql}${offsetSql}`,
          params,
        );

        // Hydrate foreign-key embeds used in TenantService
        if (parsed.embedTenant && rows.length > 0) {
          const tIds = [...new Set(rows.map((r) => String(r.tenant_id ?? "")).filter(Boolean))];
          if (tIds.length > 0) {
            const ph = tIds.map((_, i) => `$${i + 1}`).join(", ");
            const tenants = await sqlExec(
              `SELECT * FROM public."tenants" WHERE id IN (${ph})`,
              tIds,
            );
            const tMap = new Map(tenants.map((t) => [String(t.id), t]));
            for (const row of rows) {
              row.tenant = tMap.get(String(row.tenant_id ?? "")) ?? null;
            }
          }
        }

        if (parsed.embedProfile && rows.length > 0) {
          const uIds = [...new Set(rows.map((r) => String(r.user_id ?? "")).filter(Boolean))];
          if (uIds.length > 0) {
            const ph = uIds.map((_, i) => `$${i + 1}`).join(", ");
            const pCols = parsed.profileCols.map((c) => `"${c}"`).join(", ");
            const profiles = await sqlExec(
              `SELECT ${pCols} FROM public."profiles" WHERE id IN (${ph})`,
              uIds,
            );
            const pMap = new Map(profiles.map((p) => [String(p.id), p]));
            for (const row of rows) {
              row.profile = pMap.get(String(row.user_id ?? "")) ?? null;
            }
          }
        }

        if (this.wantSingle) {
          if (rows.length === 0) {
            return { data: null, error: { message: "Row not found", code: "PGRST116" }, count: totalCount };
          }
          return { data: rows[0], error: null, count: totalCount };
        }
        if (this.wantMaybeSingle) {
          return { data: rows[0] ?? null, error: null, count: totalCount };
        }
        return { data: rows, error: null, count: totalCount };
      }

      if (this.mode === "insert" || this.mode === "upsert") {
        const list = Array.isArray(this.payload)
          ? this.payload
          : this.payload
            ? [this.payload]
            : [];
        if (list.length === 0) {
          return { data: this.wantSingle || this.wantMaybeSingle ? null : [], error: null, count: 0 };
        }
        const cols = Object.keys(list[0] ?? {}).filter((c) => IDENT_RE.test(c));
        const values: unknown[] = [];
        const tupleSql = list
          .map((row) => {
            const placeholders = cols.map((c) => {
              const raw = row[c];
              values.push(
                raw !== null && typeof raw === "object" && !(raw instanceof Date)
                  ? JSON.stringify(raw)
                  : raw,
              );
              return `$${values.length}`;
            });
            return `(${placeholders.join(", ")})`;
          })
          .join(", ");

        const colList = cols.map((c) => `"${c}"`).join(", ");
        let conflictSql = "";
        if (this.mode === "upsert" && this.onConflictCols.length > 0) {
          const updates = cols
            .filter((c) => !this.onConflictCols.includes(c))
            .map((c) => `"${c}" = EXCLUDED."${c}"`)
            .join(", ");
          const target = this.onConflictCols.map((c) => `"${c}"`).join(", ");
          conflictSql = updates
            ? ` ON CONFLICT (${target}) DO UPDATE SET ${updates}`
            : ` ON CONFLICT (${target}) DO NOTHING`;
        }

        const returningSql = ` RETURNING *`;
        const rows = await sqlExec(
          `INSERT INTO public."${this.table}" (${colList}) VALUES ${tupleSql}${conflictSql}${returningSql}`,
          values,
        );
        if (this.wantSingle) return { data: rows[0] ?? null, error: null, count: rows.length };
        if (this.wantMaybeSingle) return { data: rows[0] ?? null, error: null, count: rows.length };
        return { data: rows, error: null, count: rows.length };
      }

      if (this.mode === "update") {
        const obj = (this.payload ?? {}) as Record<string, unknown>;
        const cols = Object.keys(obj).filter((c) => IDENT_RE.test(c));
        const params: unknown[] = [];
        const setSql = cols
          .map((c) => {
            const raw = obj[c];
            params.push(
              raw !== null && typeof raw === "object" && !(raw instanceof Date)
                ? JSON.stringify(raw)
                : raw,
            );
            return `"${c}" = $${params.length}`;
          })
          .join(", ");
        const whereSql = await this.buildWhere(params);
        const rows = await sqlExec(
          `UPDATE public."${this.table}" SET ${setSql}${whereSql} RETURNING *`,
          params,
        );
        if (this.wantSingle) {
          if (rows.length === 0) return { data: null, error: { message: "Row not found", code: "PGRST116" }, count: 0 };
          return { data: rows[0], error: null, count: rows.length };
        }
        if (this.wantMaybeSingle) return { data: rows[0] ?? null, error: null, count: rows.length };
        return { data: rows, error: null, count: rows.length };
      }

      if (this.mode === "delete") {
        const params: unknown[] = [];
        const whereSql = await this.buildWhere(params);
        const rows = await sqlExec(
          `DELETE FROM public."${this.table}"${whereSql} RETURNING *`,
          params,
        );
        return { data: rows, error: null, count: rows.length };
      }

      return { data: null, error: { message: "Unsupported query mode" }, count: null };
    } catch (err) {
      return { data: null, error: mapPgError(err), count: null };
    }
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }
}

const NUMERIC_COLUMNS = new Set([
  "price",
  "compare_at_price",
  "subtotal",
  "shipping_amount",
  "tax_amount",
  "total_amount",
  "unit_price",
  "line_total",
]);

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value instanceof Date) {
      out[key] = value.toISOString();
    } else if (NUMERIC_COLUMNS.has(key) && typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      out[key] = Number.isFinite(parsed) ? parsed : value;
    } else {
      out[key] = value;
    }
  }
  return out;
}

export async function createNeonCompatClient(options: {
  cookies?: CookieAdapter;
  isAdmin?: boolean;
}): Promise<SupabaseClient> {
  const dbUrl = getNeonDatabaseUrl();
  if (!dbUrl) {
    throw new Error("DATABASE_URL is not configured");
  }
  const sqlClient = neon(dbUrl);
  const sqlExec: SqlExecFn = async (text, values = []) => {
    const result = await sqlClient.query(text, values);
    return (result as Record<string, unknown>[]).map(normalizeRow);
  };
  const isAdmin = options.isAdmin === true;
  const cookieAdapter = options.cookies;

  let cachedUser: User | null | undefined = undefined;

  async function resolveSessionUser(): Promise<User | null> {
    if (cachedUser !== undefined) return cachedUser;
    if (isAdmin || !cookieAdapter) {
      cachedUser = null;
      return null;
    }
    const token = cookieAdapter.get(SESSION_COOKIE_NAME);
    if (!token || token.length < 32) {
      cachedUser = null;
      return null;
    }
    const tokenHash = await sha256Hex(token);
    const rows = await sqlExec(
      `SELECT u.id, u.email, u.full_name, u.created_at, u.updated_at
       FROM public.app_sessions s
       JOIN public.auth_users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()
       LIMIT 1`,
      [tokenHash],
    );
    const row = rows[0];
    if (!row) {
      cachedUser = null;
      return null;
    }
    cachedUser = normalizeUser({
      id: String(row.id),
      email: String(row.email),
      full_name: row.full_name ? String(row.full_name) : null,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    });
    return cachedUser;
  }

  async function createSession(userId: string): Promise<string> {
    const token = generateSessionToken();
    const tokenHash = await sha256Hex(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await sqlExec(
      `INSERT INTO public.app_sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt],
    );
    cookieAdapter?.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
    return token;
  }

  async function executeRpc(
    name: string,
    args: Record<string, unknown> = {},
  ): Promise<{ data: unknown; error: QueryError }> {
    try {
      if (name === "get_public_store_by_slug") {
        const rows = await sqlExec(
          `SELECT * FROM public.get_public_store_by_slug($1)`,
          [args.p_slug],
        );
        return { data: rows, error: null };
      }
      if (name === "get_public_store_cart") {
        const rows = await sqlExec(
          `SELECT public.get_public_store_cart($1, $2) AS result`,
          [args.p_slug, args.p_session_token],
        );
        return { data: rows[0]?.result ?? null, error: null };
      }
      if (name === "set_public_store_cart_item") {
        const rows = await sqlExec(
          `SELECT public.set_public_store_cart_item($1, $2, $3::uuid, $4::int) AS result`,
          [args.p_slug, args.p_session_token, args.p_product_id, args.p_quantity],
        );
        return { data: rows[0]?.result ?? null, error: null };
      }
      if (name === "add_public_store_cart_item") {
        const rows = await sqlExec(
          `SELECT public.add_public_store_cart_item($1, $2, $3::uuid, $4::int) AS result`,
          [args.p_slug, args.p_session_token, args.p_product_id, args.p_quantity ?? 1],
        );
        return { data: rows[0]?.result ?? null, error: null };
      }
      if (name === "remove_public_store_cart_item") {
        const rows = await sqlExec(
          `SELECT public.remove_public_store_cart_item($1, $2, $3::uuid) AS result`,
          [args.p_slug, args.p_session_token, args.p_product_id],
        );
        return { data: rows[0]?.result ?? null, error: null };
      }
      if (name === "create_public_store_order") {
        const rows = await sqlExec(
          `SELECT public.create_public_store_order($1,$2,$3::uuid,$4,$5,$6,$7,$8,$9,$10,$11,$12) AS result`,
          [
            args.p_slug,
            args.p_session_token,
            args.p_idempotency_key,
            args.p_customer_name,
            args.p_customer_phone,
            args.p_customer_email,
            args.p_address_line1,
            args.p_address_line2 ?? "",
            args.p_city,
            args.p_region ?? "",
            args.p_postal_code ?? "",
            args.p_country_code,
          ],
        );
        return { data: rows[0]?.result ?? null, error: null };
      }
      if (name === "get_public_store_order") {
        const rows = await sqlExec(
          `SELECT public.get_public_store_order($1, $2, $3) AS result`,
          [args.p_slug, args.p_order_number, args.p_session_token],
        );
        return { data: rows[0]?.result ?? null, error: null };
      }
      if (name === "create_tenant_with_owner") {
        const user = await resolveSessionUser();
        if (!user) return { data: null, error: { message: "Authentication required", code: "42501" } };
        const cleanName = String(args.p_name ?? "").trim();
        const cleanSlug = String(args.p_slug ?? "").trim().toLowerCase();
        const cleanCurrency = String(args.p_currency ?? "USD").trim().toUpperCase();
        const tenantRows = await sqlExec(
          `INSERT INTO public.tenants (name, slug, currency, created_by)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [cleanName, cleanSlug, cleanCurrency, user.id],
        );
        const tenant = tenantRows[0];
        if (!tenant) return { data: null, error: { message: "Failed to create store" } };
        await sqlExec(
          `INSERT INTO public.tenant_memberships (tenant_id, user_id, role, invited_by)
           VALUES ($1, $2, 'owner', $2)`,
          [tenant.id, user.id],
        );
        await sqlExec(
          `INSERT INTO public.store_settings (tenant_id) VALUES ($1) ON CONFLICT (tenant_id) DO NOTHING`,
          [tenant.id],
        );
        return { data: tenant, error: null };
      }
      if (name === "add_tenant_member_by_email") {
        const user = await resolveSessionUser();
        if (!user) return { data: null, error: { message: "Authentication required", code: "42501" } };
        const tenantId = String(args.p_tenant_id ?? "");
        const role = String(args.p_role ?? "");
        const email = String(args.p_email ?? "").trim().toLowerCase();
        const callerRows = await sqlExec(
          `SELECT role FROM public.tenant_memberships WHERE tenant_id = $1 AND user_id = $2`,
          [tenantId, user.id],
        );
        const callerRole = callerRows[0]?.role;
        if (callerRole !== "owner" && callerRole !== "admin") {
          return { data: null, error: { message: "Forbidden: insufficient tenant permissions", code: "42501" } };
        }
        if (role === "owner" && callerRole !== "owner") {
          return { data: null, error: { message: "Forbidden: only an owner can assign owner role", code: "42501" } };
        }
        const targetRows = await sqlExec(
          `SELECT id FROM public.profiles WHERE lower(email) = $1 LIMIT 1`,
          [email],
        );
        const targetId = targetRows[0]?.id;
        if (!targetId) {
          return { data: null, error: { message: "No registered user found with that email address", code: "P0002" } };
        }
        const inserted = await sqlExec(
          `INSERT INTO public.tenant_memberships (tenant_id, user_id, role, invited_by)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [tenantId, targetId, role, user.id],
        );
        return { data: inserted[0] ?? null, error: null };
      }
      if (name === "update_store_order_status") {
        const user = await resolveSessionUser();
        if (!user) return { data: null, error: { message: "Authentication required", code: "42501" } };
        const tenantId = String(args.p_tenant_id ?? "");
        const orderId = String(args.p_order_id ?? "");
        const nextStatus = String(args.p_status ?? "");
        const membership = await sqlExec(
          `SELECT role FROM public.tenant_memberships WHERE tenant_id = $1 AND user_id = $2`,
          [tenantId, user.id],
        );
        if (!membership[0]) {
          return { data: null, error: { message: "Forbidden: insufficient order permissions", code: "42501" } };
        }
        const updated = await sqlExec(
          `UPDATE public.store_orders SET status = $3 WHERE tenant_id = $1 AND id = $2 RETURNING *`,
          [tenantId, orderId, nextStatus],
        );
        if (!updated[0]) {
          return { data: null, error: { message: "Order not found in this workspace", code: "P0002" } };
        }
        return { data: updated[0], error: null };
      }

      return { data: null, error: { message: `Unknown RPC: ${name}` } };
    } catch (err) {
      return { data: null, error: mapPgError(err) };
    }
  }

  const client = {
    from: (table: string) =>
      new NeonQueryBuilder(
        sqlExec,
        table,
        async () => (await resolveSessionUser())?.id ?? null,
        isAdmin,
      ),
    rpc: executeRpc,
    auth: {
      async getUser() {
        try {
          const user = await resolveSessionUser();
          return { data: { user }, error: null };
        } catch (err) {
          return { data: { user: null }, error: mapPgError(err) };
        }
      },
      async getSession() {
        const user = await resolveSessionUser();
        return {
          data: {
            session: user ? { user, access_token: "neon-session" } : null,
          },
          error: null,
        };
      },
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        try {
          const normalized = email.trim().toLowerCase();
          const rows = await sqlExec(
            `SELECT id, email, password_hash, full_name, created_at, updated_at
             FROM public.auth_users WHERE email = $1 LIMIT 1`,
            [normalized],
          );
          const row = rows[0];
          if (!row) {
            return { data: { user: null, session: null }, error: { message: "Invalid email or password" } };
          }
          const ok = await verifyPassword(password, String(row.password_hash));
          if (!ok) {
            return { data: { user: null, session: null }, error: { message: "Invalid email or password" } };
          }
          const user = normalizeUser({
            id: String(row.id),
            email: String(row.email),
            full_name: row.full_name ? String(row.full_name) : null,
            created_at: String(row.created_at),
            updated_at: String(row.updated_at),
          });
          await createSession(user.id);
          cachedUser = user;
          return { data: { user, session: { user } }, error: null };
        } catch (err) {
          return { data: { user: null, session: null }, error: mapPgError(err) };
        }
      },
      async signUp({
        email,
        password,
        options: signUpOpts,
      }: {
        email: string;
        password: string;
        options?: { data?: { full_name?: string } };
      }) {
        try {
          const normalized = email.trim().toLowerCase();
          const fullName = signUpOpts?.data?.full_name?.trim() || null;
          const existing = await sqlExec(
            `SELECT id FROM public.auth_users WHERE email = $1 LIMIT 1`,
            [normalized],
          );
          if (existing.length > 0) {
            return {
              data: { user: null, session: null },
              error: { message: "An account with this email already exists" },
            };
          }
          const pwHash = await hashPassword(password);
          const rows = await sqlExec(
            `INSERT INTO public.auth_users (email, password_hash, full_name)
             VALUES ($1, $2, $3)
             RETURNING id, email, full_name, created_at, updated_at`,
            [normalized, pwHash, fullName],
          );
          const row = rows[0];
          if (!row) {
            return { data: { user: null, session: null }, error: { message: "Could not create user" } };
          }
          await sqlExec(
            `INSERT INTO public.profiles (id, email, full_name)
             VALUES ($1, $2, $3)
             ON CONFLICT (id) DO NOTHING`,
            [row.id, normalized, fullName],
          );
          const user = normalizeUser({
            id: String(row.id),
            email: String(row.email),
            full_name: row.full_name ? String(row.full_name) : null,
            created_at: String(row.created_at),
            updated_at: String(row.updated_at),
          });
          await createSession(user.id);
          cachedUser = user;
          return { data: { user, session: { user } }, error: null };
        } catch (err) {
          return { data: { user: null, session: null }, error: mapPgError(err) };
        }
      },
      async signOut() {
        try {
          const token = cookieAdapter?.get(SESSION_COOKIE_NAME);
          if (token) {
            const tokenHash = await sha256Hex(token);
            await sqlExec(`DELETE FROM public.app_sessions WHERE token_hash = $1`, [tokenHash]);
          }
          cookieAdapter?.delete(SESSION_COOKIE_NAME);
          cachedUser = null;
          return { error: null };
        } catch (err) {
          return { error: mapPgError(err) };
        }
      },
      async updateUser({ password }: { password?: string }) {
        const user = await resolveSessionUser();
        if (!user) return { data: { user: null }, error: { message: "Not authenticated" } };
        if (password) {
          const pwHash = await hashPassword(password);
          await sqlExec(`UPDATE public.auth_users SET password_hash = $2 WHERE id = $1`, [
            user.id,
            pwHash,
          ]);
        }
        return { data: { user }, error: null };
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null };
      },
      async exchangeCodeForSession() {
        return { data: { session: null }, error: { message: "OAuth callback is not enabled on Neon auth" } };
      },
    },
  };

  return client as unknown as SupabaseClient;
}

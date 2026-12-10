import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Loads .env.local into process.env for local Vitest execution when keys are not
 * already present in the shell environment. Never logs or prints secret values.
 */
function loadEnvLocalIfPresent(): void {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (!match?.[1] || match[2] === undefined) continue;
    const key = match[1];
    if (!process.env[key]) {
      process.env[key] = match[2].trim().replace(/^["']|["']$/g, "");
    }
  }
}

loadEnvLocalIfPresent();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const hasLiveSupabase = Boolean(
  supabaseUrl &&
    anonKey &&
    serviceRoleKey &&
    !supabaseUrl.includes("your-project-ref"),
);

const describeIfSupabase = hasLiveSupabase ? describe : describe.skip;

describeIfSupabase("Multi-Tenant RLS & Security Isolation (Live Supabase)", () => {
  let adminClient: SupabaseClient;
  let userAClient: SupabaseClient;
  let userBClient: SupabaseClient;
  let userCClient: SupabaseClient;
  let userDClient: SupabaseClient;
  let anonClient: SupabaseClient;

  let userAId = "";
  let userBId = "";
  let userCId = "";
  let userDId = "";
  let tenantAId = "";
  let tenantBId = "";
  let userAMembershipId = "";
  let userBMembershipId = "";
  let userCMembershipId = "";

  const suffix = Date.now().toString(36);
  const emailA = `owner-a-${suffix}@test.local`;
  const emailB = `owner-b-${suffix}@test.local`;
  const emailC = `admin-c-${suffix}@test.local`;
  const emailD = `member-d-${suffix}@test.local`;
  const password = "TestPassword!2026";

  beforeAll(async () => {
    adminClient = createClient(supabaseUrl!, serviceRoleKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const createTestUser = async (email: string, fullName: string) => {
      const { data, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error || !data.user) {
        throw new Error(`Failed creating test user ${email}: ${error?.message}`);
      }
      return data.user.id;
    };

    userAId = await createTestUser(emailA, "Owner A");
    userBId = await createTestUser(emailB, "Owner B");
    userCId = await createTestUser(emailC, "Admin C");
    userDId = await createTestUser(emailD, "Merchandiser D");

    const signInAs = async (email: string) => {
      const client = createClient(supabaseUrl!, anonKey!, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return client;
    };

    userAClient = await signInAs(emailA);
    userBClient = await signInAs(emailB);
    userCClient = await signInAs(emailC);
    userDClient = await signInAs(emailD);
    anonClient = createClient(supabaseUrl!, anonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: tA, error: errA } = await userAClient.rpc("create_tenant_with_owner", {
      p_name: "Tenant A Brand",
      p_slug: `tenant-a-${suffix}`,
      p_currency: "USD",
    });
    if (errA || !tA) throw errA ?? new Error("Tenant A creation failed");
    tenantAId = tA.id;

    const { data: tB, error: errB } = await userBClient.rpc("create_tenant_with_owner", {
      p_name: "Tenant B Brand",
      p_slug: `tenant-b-${suffix}`,
      p_currency: "EUR",
    });
    if (errB || !tB) throw errB ?? new Error("Tenant B creation failed");
    tenantBId = tB.id;

    const { data: mA } = await userAClient
      .from("tenant_memberships")
      .select("id")
      .eq("tenant_id", tenantAId)
      .eq("user_id", userAId)
      .single();
    userAMembershipId = mA!.id;

    const { data: mB } = await userBClient
      .from("tenant_memberships")
      .select("id")
      .eq("tenant_id", tenantBId)
      .eq("user_id", userBId)
      .single();
    userBMembershipId = mB!.id;
  });

  afterAll(async () => {
    if (tenantAId) await adminClient.from("tenants").delete().eq("id", tenantAId);
    if (tenantBId) await adminClient.from("tenants").delete().eq("id", tenantBId);
    if (userAId) await adminClient.auth.admin.deleteUser(userAId);
    if (userBId) await adminClient.auth.admin.deleteUser(userBId);
    if (userCId) await adminClient.auth.admin.deleteUser(userCId);
    if (userDId) await adminClient.auth.admin.deleteUser(userDId);
  });

  it("auto-provisions profiles and enforces platform-admin access restrictions", async () => {
    const { data: profileA, error: readErr } = await userAClient
      .from("profiles")
      .select("id, is_platform_admin")
      .eq("id", userAId)
      .single();
    expect(readErr).toBeNull();
    expect(profileA?.is_platform_admin).toBe(false);

    // Ordinary user cannot modify is_platform_admin
    const { error: escalateErr } = await userAClient
      .from("profiles")
      .update({ is_platform_admin: true })
      .eq("id", userAId);
    expect(escalateErr).not.toBeNull();

    // is_platform_admin() returns false for ordinary authenticated users and is blocked for anon
    const { data: isAdminA, error: adminCheckErr } = await userAClient.rpc("is_platform_admin");
    expect(adminCheckErr).toBeNull();
    expect(isAdminA).toBe(false);

    const { error: anonAdminCheckErr } = await anonClient.rpc("is_platform_admin");
    expect(anonAdminCheckErr).not.toBeNull();
  });

  it("blocks cross-tenant SELECT, INSERT, UPDATE, DELETE, and RPC operations", async () => {
    // SELECT Tenant B as User A -> empty
    const { data: readTenantB } = await userAClient
      .from("tenants")
      .select("*")
      .eq("id", tenantBId);
    expect(readTenantB).toEqual([]);

    // UPDATE Tenant B as User A -> empty (blocked by RLS)
    const { data: updateTenantB } = await userAClient
      .from("tenants")
      .update({ name: "Hacked B" })
      .eq("id", tenantBId)
      .select("*");
    expect(updateTenantB).toEqual([]);

    // DELETE Tenant B as User A -> empty (blocked by RLS)
    const { data: deleteTenantB } = await userAClient
      .from("tenants")
      .delete()
      .eq("id", tenantBId)
      .select("*");
    expect(deleteTenantB).toEqual([]);

    // SELECT / INSERT / UPDATE / DELETE Tenant B memberships as User A
    const { data: readMembershipsB } = await userAClient
      .from("tenant_memberships")
      .select("*")
      .eq("tenant_id", tenantBId);
    expect(readMembershipsB).toEqual([]);

    const { error: insertMembershipB } = await userAClient
      .from("tenant_memberships")
      .insert({ tenant_id: tenantBId, user_id: userAId, role: "owner" });
    expect(insertMembershipB).not.toBeNull();

    const { data: updateMembershipB } = await userAClient
      .from("tenant_memberships")
      .update({ role: "support" })
      .eq("id", userBMembershipId)
      .select("*");
    expect(updateMembershipB).toEqual([]);

    const { data: deleteMembershipB } = await userAClient
      .from("tenant_memberships")
      .delete()
      .eq("id", userBMembershipId)
      .select("*");
    expect(deleteMembershipB).toEqual([]);

    // SELECT User B profile as User A -> empty
    const { data: readProfileB } = await userAClient
      .from("profiles")
      .select("*")
      .eq("id", userBId);
    expect(readProfileB).toEqual([]);

    // Cross-tenant RPC blocked
    const { error: crossAddErr } = await userAClient.rpc("add_tenant_member_by_email", {
      p_tenant_id: tenantBId,
      p_email: emailC,
      p_role: "admin",
    });
    expect(crossAddErr).not.toBeNull();
  });

  it("blocks anonymous execution of SECURITY DEFINER RPCs", async () => {
    const { error: anonTenantErr } = await anonClient.rpc("create_tenant_with_owner", {
      p_name: "Anon Store",
      p_slug: `anon-${suffix}`,
      p_currency: "USD",
    });
    expect(anonTenantErr).not.toBeNull();

    const { error: anonMemberCheckErr } = await anonClient.rpc("is_tenant_member", {
      p_tenant_id: tenantAId,
    });
    expect(anonMemberCheckErr).not.toBeNull();
  });

  it("enforces owner, admin, and member permissions plus last-owner protection", async () => {
    // Owner A adds User C (admin) and User D (merchandiser)
    const { data: addedC, error: addCErr } = await userAClient.rpc("add_tenant_member_by_email", {
      p_tenant_id: tenantAId,
      p_email: emailC,
      p_role: "admin",
    });
    expect(addCErr).toBeNull();
    userCMembershipId = addedC.id;

    const { data: addedD, error: addDErr } = await userAClient.rpc("add_tenant_member_by_email", {
      p_tenant_id: tenantAId,
      p_email: emailD,
      p_role: "merchandiser",
    });
    expect(addDErr).toBeNull();

    // Non-admin member (merchandiser) can read Tenant A & roster, but cannot mutate tenant or team
    const { data: memberReadTenantA, error: memberReadErr } = await userDClient
      .from("tenants")
      .select("id, slug")
      .eq("id", tenantAId)
      .single();
    expect(memberReadErr).toBeNull();
    expect(memberReadTenantA?.id).toBe(tenantAId);

    const { data: memberUpdateTenantA } = await userDClient
      .from("tenants")
      .update({ name: "Unauthorized Rename" })
      .eq("id", tenantAId)
      .select("*");
    expect(memberUpdateTenantA).toEqual([]);

    const { error: memberAddErr } = await userDClient.rpc("add_tenant_member_by_email", {
      p_tenant_id: tenantAId,
      p_email: emailB,
      p_role: "support",
    });
    expect(memberAddErr).not.toBeNull();

    const { data: memberDeleteSelf } = await userDClient
      .from("tenant_memberships")
      .delete()
      .eq("id", addedD.id)
      .select("*");
    expect(memberDeleteSelf).toEqual([]);

    // Admin C cannot assign owner privileges, promote self, or remove Owner A
    const { error: adminAssignOwnerErr } = await userCClient.rpc("add_tenant_member_by_email", {
      p_tenant_id: tenantAId,
      p_email: emailB,
      p_role: "owner",
    });
    expect(adminAssignOwnerErr).not.toBeNull();

    const { error: adminPromoteSelfErr } = await userCClient
      .from("tenant_memberships")
      .update({ role: "owner" })
      .eq("id", userCMembershipId);
    expect(adminPromoteSelfErr).not.toBeNull();

    const { data: adminDeleteOwner } = await userCClient
      .from("tenant_memberships")
      .delete()
      .eq("id", userAMembershipId)
      .select("*");
    expect(adminDeleteOwner).toEqual([]);

    // Last owner A cannot demote or delete themselves
    const { error: demoteLastOwnerErr } = await userAClient
      .from("tenant_memberships")
      .update({ role: "admin" })
      .eq("id", userAMembershipId);
    expect(demoteLastOwnerErr).not.toBeNull();

    const { error: deleteLastOwnerErr } = await userAClient
      .from("tenant_memberships")
      .delete()
      .eq("id", userAMembershipId);
    expect(deleteLastOwnerErr).not.toBeNull();
  });
});

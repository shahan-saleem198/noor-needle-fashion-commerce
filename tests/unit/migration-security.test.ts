import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");

describe("Milestone 1 SQL Migrations & Security Contracts", () => {
  const expectedFiles = [
    "0001_core_profiles_and_auth.sql",
    "0002_tenants_and_memberships.sql",
    "0003_core_tenancy_rls.sql",
  ];
  const draftFiles = [
    "0004_store_settings_and_branding.sql",
    "0005_branding_storage_bucket_and_rls.sql",
  ];

  it("contains the ordered Milestone 1 migrations without rejecting later drafts", () => {
    const actual = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    const milestoneOne = actual.filter((file) => /^000[1-3]_/.test(file));
    expect(milestoneOne).toEqual(expectedFiles);
  });

  it("keeps later draft migrations explicitly marked as drafts", () => {
    for (const file of draftFiles) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      expect(sql.slice(0, 180)).toMatch(/DRAFT\s*-\s*DO NOT APPLY/i);
    }
  });

  it("enforces is_platform_admin immutability and restricts handle_new_user execution", () => {
    const sql0001 = fs.readFileSync(path.join(migrationsDir, expectedFiles[0]!), "utf8");
    expect(sql0001).toContain("protect_profile_admin_flag");
    expect(sql0001).toContain("REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated");
    expect(sql0001).toContain("GRANT UPDATE (full_name, avatar_url) ON public.profiles TO authenticated");
  });

  it("protects last tenant owner concurrently and restricts create_tenant_with_owner", () => {
    const sql0002 = fs.readFileSync(path.join(migrationsDir, expectedFiles[1]!), "utf8");
    expect(sql0002).toContain("protect_last_tenant_owner");
    expect(sql0002).toContain("pg_advisory_xact_lock");
    expect(sql0002).toContain("REVOKE ALL ON FUNCTION public.protect_last_tenant_owner() FROM PUBLIC, anon, authenticated");
    expect(sql0002).toContain("REVOKE ALL ON FUNCTION public.create_tenant_with_owner(text, text, char) FROM PUBLIC, anon");
    expect(sql0002).toContain("GRANT EXECUTE ON FUNCTION public.create_tenant_with_owner(text, text, char) TO authenticated");
  });

  it("enables RLS, locks down SECURITY DEFINER helpers, and blocks admin owner assignment", () => {
    const sql0003 = fs.readFileSync(path.join(migrationsDir, expectedFiles[2]!), "utf8");
    expect(sql0003).toContain("ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY");
    expect(sql0003).toContain("ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY");
    expect(sql0003).toContain("ALTER TABLE public.tenant_memberships ENABLE ROW LEVEL SECURITY");
    expect(sql0003).toContain("REVOKE ALL ON FUNCTION public.is_tenant_member(uuid, text[]) FROM PUBLIC, anon");
    expect(sql0003).toContain("REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon");
    expect(sql0003).toContain("REVOKE ALL ON FUNCTION public.add_tenant_member_by_email(uuid, text, text) FROM PUBLIC, anon");
    expect(sql0003).toContain("role IN ('admin', 'merchandiser', 'support')");
    expect(sql0003).toContain("role <> 'owner'");
  });
});

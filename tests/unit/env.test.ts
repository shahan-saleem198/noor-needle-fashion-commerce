import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "@/lib/env";
import { parseServerEnv } from "@/lib/env.server";

describe("Environment validation", () => {
  const validPublic = {
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_ROOT_DOMAIN: "localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-123",
  };

  it("parses valid public environment variables", () => {
    const parsed = parsePublicEnv(validPublic);
    expect(parsed.NEXT_PUBLIC_SUPABASE_URL).toBe("https://example.supabase.co");
  });

  it("fails safely when required public variables are missing or invalid", () => {
    expect(() =>
      parsePublicEnv({
        ...validPublic,
        NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      }),
    ).toThrow(/Invalid public environment configuration/);
  });

  it("parses valid server environment variables", () => {
    const parsed = parseServerEnv({
      ...validPublic,
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
      SESSION_SIGNING_SECRET: "a-very-long-random-secret-key-at-least-32-chars",
    });
    expect(parsed.SUPABASE_SERVICE_ROLE_KEY).toBe("service-role-key");
  });

  it("fails safely when server secrets are missing or too short", () => {
    expect(() =>
      parseServerEnv({
        ...validPublic,
        SUPABASE_SERVICE_ROLE_KEY: "",
        SESSION_SIGNING_SECRET: "short",
      }),
    ).toThrow(/Invalid server environment configuration/);
  });
});

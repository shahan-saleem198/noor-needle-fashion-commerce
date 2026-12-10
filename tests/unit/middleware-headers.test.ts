import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }),
    },
  }),
}));

import { updateSession } from "@/lib/supabase/middleware";

describe("Middleware header sanitization", () => {
  it("strips untrusted client x-tenant-* headers and sets verified candidate slug from path", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    process.env.NEXT_PUBLIC_ROOT_DOMAIN = "localhost:3000";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    const req = new NextRequest("http://localhost:3000/dashboard/maison-solis/team", {
      headers: {
        "x-tenant-id": "spoofed-tenant-b-id",
        "x-tenant-slug": "spoofed-tenant-b",
        "x-tenant-role": "owner",
      },
    });

    const res = await updateSession(req);
    expect(res.headers.get("x-middleware-request-x-tenant-id")).toBeNull();
    expect(res.headers.get("x-middleware-request-x-tenant-role")).toBeNull();
    expect(res.headers.get("x-middleware-request-x-tenant-slug")).toBeNull();
    expect(res.headers.get("x-middleware-request-x-tenant-candidate-slug")).toBe("maison-solis");
  });
});

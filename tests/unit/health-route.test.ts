import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("reports service health and the latest completed milestone", async () => {
    const response = await GET();
    const payload = (await response.json()) as {
      status: string;
      service: string;
      milestone: number;
      timestamp: string;
    };

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      status: "ok",
      service: "ai-fashion-commerce-saas",
      milestone: 9,
    });
    expect(Number.isNaN(Date.parse(payload.timestamp))).toBe(false);
  });
});

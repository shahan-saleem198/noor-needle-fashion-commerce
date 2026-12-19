import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { getNeonDatabaseUrl, isBlobConfigured } from "@/lib/neon/config";

export async function GET() {
  const dbUrl = getNeonDatabaseUrl();
  let databaseConnected = false;

  if (dbUrl) {
    try {
      const sqlClient = neon(dbUrl);
      await sqlClient.query("SELECT 1 AS ok", []);
      databaseConnected = true;
    } catch {
      databaseConnected = false;
    }
  }

  return NextResponse.json(
    {
      status: "ok",
      service: "ai-fashion-commerce-saas",
      milestone: 9,
      database: {
        provider: dbUrl ? "neon-postgres" : "unconfigured",
        configured: Boolean(dbUrl),
        connected: databaseConnected,
      },
      storage: {
        provider: isBlobConfigured() ? "vercel-blob" : "unconfigured",
        configured: isBlobConfigured(),
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}

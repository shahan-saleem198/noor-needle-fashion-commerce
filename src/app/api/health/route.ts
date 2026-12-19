import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "ai-fashion-commerce-saas",
      milestone: 9,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}

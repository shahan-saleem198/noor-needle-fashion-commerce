import { NextResponse } from "next/server";
import { AppError } from "@/domain/common/errors";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { PaymentService } from "@/services/payments/payment.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  try {
    const { provider } = await context.params;
    const result = await PaymentService.processWebhookRequest({
      request,
      providerId: provider,
      adminClientFactory: createAdminSupabaseClient,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json(
        { received: false, error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { received: false, error: "Payment webhook processing failed" },
      { status: 500 },
    );
  }
}

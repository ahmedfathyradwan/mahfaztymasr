import { NextResponse } from "next/server";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { reverseTransactionSchema } from "@/lib/validation";
import { reverseFinancialTransaction } from "@/lib/ledger-service";
import { handleApiError } from "@/lib/api-helpers";
import { getClientIp } from "@/lib/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireShopSession();
    const { id } = await context.params;
    const body = await request.json();
    const { reason } = reverseTransactionSchema.parse(body);

    await connectDB();

    const result = await reverseFinancialTransaction({
      sessionUser: session,
      transactionId: id,
      reason,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

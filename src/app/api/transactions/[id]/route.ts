import { NextResponse } from "next/server";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { deleteTransactionSchema, editTransactionSchema } from "@/lib/validation";
import {
  deleteFinancialTransaction,
  editFinancialTransaction,
} from "@/lib/ledger-service";
import { handleApiError } from "@/lib/api-helpers";
import { getClientIp } from "@/lib/audit";
import { toPiastres } from "@/lib/money";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireShopSession();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = editTransactionSchema.parse(body);

    await connectDB();

    const result = await editFinancialTransaction({
      sessionUser: session,
      transactionId: id,
      amountPiastres: toPiastres(parsed.amountEgp),
      cashAmountPiastres: toPiastres(parsed.cashAmountEgp),
      shopPassword: parsed.shopPassword,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireShopSession();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = deleteTransactionSchema.parse(body);

    await connectDB();

    const result = await deleteFinancialTransaction({
      sessionUser: session,
      transactionId: id,
      shopPassword: parsed.shopPassword,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

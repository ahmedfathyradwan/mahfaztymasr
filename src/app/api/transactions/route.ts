import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Transaction } from "@/models";
import { createTransactionSchema } from "@/lib/validation";
import { createFinancialTransaction } from "@/lib/ledger-service";
import { handleApiError } from "@/lib/api-helpers";
import { getClientIp } from "@/lib/audit";
import { toPiastres } from "@/lib/money";

export async function GET(request: Request) {
  try {
    const session = await requireShopSession();
    await connectDB();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") ?? 20)));
    const search = (searchParams.get("search") ?? "").trim();
    const walletId = searchParams.get("walletId") ?? "";
    const type = searchParams.get("type") ?? "";
    const status = searchParams.get("status") ?? "";
    const from = searchParams.get("from") ?? "";
    const to = searchParams.get("to") ?? "";

    const filter: Record<string, unknown> = {
      shopId: new mongoose.Types.ObjectId(session.shopId),
    };

    if (walletId && mongoose.isValidObjectId(walletId)) {
      const wId = new mongoose.Types.ObjectId(walletId);
      filter.$or = [{ walletId: wId }, { destinationWalletId: wId }];
    }
    if (type) filter.type = type;
    if (status) filter.status = status;

    if (from || to) {
      filter.dateKey = {};
      if (from) (filter.dateKey as Record<string, string>).$gte = from;
      if (to) (filter.dateKey as Record<string, string>).$lte = to;
    }

    if (search) {
      const searchOr = [
        { customerPhone: { $regex: search, $options: "i" } },
        { referenceNumber: { $regex: search, $options: "i" } },
        { notes: { $regex: search, $options: "i" } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    const [items, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ transactionDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("walletId", "displayName providerNameAr providerCode color secondaryColor")
        .populate("destinationWalletId", "displayName providerNameAr providerCode color")
        .lean(),
      Transaction.countDocuments(filter),
    ]);

    return NextResponse.json({
      transactions: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireShopSession();
    const body = await request.json();
    const parsed = createTransactionSchema.parse(body);

    await connectDB();

    const transactionDate = parsed.transactionDate
      ? new Date(parsed.transactionDate)
      : new Date();

    const result = await createFinancialTransaction({
      sessionUser: session,
      type: parsed.type,
      walletId: parsed.walletId,
      destinationWalletId: parsed.destinationWalletId,
      amountPiastres: toPiastres(parsed.amountEgp),
      cashAmountPiastres:
        typeof parsed.cashAmountEgp === "number"
          ? toPiastres(parsed.cashAmountEgp)
          : undefined,
      commissionPiastres:
        typeof parsed.commissionEgp === "number"
          ? toPiastres(parsed.commissionEgp)
          : undefined,
      commissionSource: parsed.commissionSource,
      transactionCostPiastres:
        typeof parsed.transactionCostEgp === "number"
          ? toPiastres(parsed.transactionCostEgp)
          : undefined,
      customerPhone: parsed.customerPhone,
      referenceNumber: parsed.referenceNumber,
      notes: parsed.notes,
      transactionDate: Number.isNaN(transactionDate.getTime())
        ? new Date()
        : transactionDate,
      idempotencyKey: parsed.idempotencyKey,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(result, { status: result.deduplicated ? 200 : 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

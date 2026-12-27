import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { CommissionRule } from "@/models";
import { calculateCommissionFromRules } from "@/lib/commission-engine";
import { toPiastres } from "@/lib/money";
import { handleApiError } from "@/lib/api-helpers";
import type { TransactionType } from "@/lib/constants";

export async function GET(request: Request) {
  try {
    const session = await requireShopSession();
    const { searchParams } = new URL(request.url);
    const providerCode = searchParams.get("providerCode") ?? "*";
    const transactionType = searchParams.get("type") as Exclude<TransactionType, "reversal">;
    const amountEgp = Number(searchParams.get("amountEgp") ?? "0");

    if (!transactionType || !Number.isFinite(amountEgp) || amountEgp <= 0) {
      return NextResponse.json({
        matchedRule: false,
        commissionPiastres: 0,
        transactionCostPiastres: 0,
        commissionEgp: 0,
      });
    }

    await connectDB();
    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const rules = await CommissionRule.find({
      shopId: shopObjId,
      isActive: true,
      transactionType,
    }).lean();

    const calc = calculateCommissionFromRules(
      rules,
      providerCode,
      transactionType,
      toPiastres(amountEgp)
    );

    return NextResponse.json({
      ...calc,
      commissionEgp: calc.commissionPiastres / 100,
      transactionCostEgp: calc.transactionCostPiastres / 100,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

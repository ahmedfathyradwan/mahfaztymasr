import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { CommissionRule } from "@/models";
import { commissionRuleSchema } from "@/lib/validation";
import { handleApiError } from "@/lib/api-helpers";
import { toPiastres } from "@/lib/money";

export async function GET() {
  try {
    const session = await requireShopSession();
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const rules = await CommissionRule.find({ shopId: shopObjId })
      .sort({ transactionType: 1, providerCode: 1 })
      .lean();

    return NextResponse.json({ rules });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireShopSession();
    const body = await request.json();
    const parsed = commissionRuleSchema.parse(body);

    await connectDB();
    const shopObjId = new mongoose.Types.ObjectId(session.shopId);

    const rule = await CommissionRule.findOneAndUpdate(
      {
        shopId: shopObjId,
        providerCode: parsed.providerCode.toLowerCase(),
        transactionType: parsed.transactionType,
      },
      {
        $set: {
          mode: parsed.mode,
          fixedPiastres: toPiastres(parsed.fixedEgp),
          percentageBps: Math.round(parsed.percentage * 100),
          minPiastres: toPiastres(parsed.minEgp),
          maxPiastres:
            typeof parsed.maxEgp === "number" && parsed.maxEgp > 0
              ? toPiastres(parsed.maxEgp)
              : null,
          transactionCostPiastres: toPiastres(parsed.transactionCostEgp),
          tiers: (parsed.tiers ?? []).map((t) => ({
            minPiastres: toPiastres(t.minEgp),
            maxPiastres: toPiastres(t.maxEgp),
            fixedPiastres: toPiastres(t.fixedEgp),
            percentageBps: Math.round(t.percentage * 100),
          })),
          isActive: parsed.isActive,
          notes: parsed.notes,
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({ rule }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { DailySummary, Shop } from "@/models";
import { dailyClosingSchema } from "@/lib/validation";
import { AppError, handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";
import { toPiastres } from "@/lib/money";

export async function POST(request: Request) {
  try {
    const session = await requireShopSession();
    const body = await request.json();
    const parsed = dailyClosingSchema.parse(body);

    await connectDB();
    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const shop = await Shop.findById(shopObjId).select("currentCashPiastres").lean();
    if (!shop) throw new AppError("المحل غير موجود", 404);

    const expectedCash = shop.currentCashPiastres;
    const actualCash = toPiastres(parsed.actualCashEgp);
    const diff = actualCash - expectedCash;

    const summary = await DailySummary.findOneAndUpdate(
      { shopId: shopObjId, dateKey: parsed.dateKey },
      {
        $set: {
          closingExpectedCashPiastres: expectedCash,
          closingActualCashPiastres: actualCash,
          cashDifferencePiastres: diff,
          isClosed: true,
          closedAt: new Date(),
          closedBy: new mongoose.Types.ObjectId(session.userId),
          closedByName: session.name,
          closingNotes: parsed.notes,
        },
      },
      { upsert: true, new: true }
    );

    await logAudit({
      shopId: session.shopId,
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "cash.daily_closing",
      entityType: "DailySummary",
      entityId: String(summary._id),
      details: {
        dateKey: parsed.dateKey,
        expectedCashPiastres: expectedCash,
        actualCashPiastres: actualCash,
        differencePiastres: diff,
      },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ summary });
  } catch (error) {
    return handleApiError(error);
  }
}

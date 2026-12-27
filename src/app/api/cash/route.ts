import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB, withOptionalTransaction } from "@/lib/db";
import { CashLedger, DailySummary, Shop } from "@/models";
import { cashAdjustmentSchema } from "@/lib/validation";
import { recordCashLedgerEntry, upsertDailySummaryDelta } from "@/lib/ledger-service";
import { handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";
import { toPiastres } from "@/lib/money";
import { getDateKey } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const session = await requireShopSession();
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const { searchParams } = new URL(request.url);
    const dateKey = searchParams.get("dateKey") || getDateKey();

    const [shop, todaySummary, entries, todayEntriesAgg, recentClosings] =
      await Promise.all([
        Shop.findById(shopObjId).select("name openingCashPiastres currentCashPiastres").lean(),
        DailySummary.findOne({ shopId: shopObjId, dateKey }).lean(),
        CashLedger.find({ shopId: shopObjId })
          .sort({ entryDate: -1, createdAt: -1 })
          .limit(60)
          .lean(),
        CashLedger.aggregate([
          { $match: { shopId: shopObjId, dateKey } },
          {
            $group: {
              _id: null,
              totalIn: {
                $sum: { $cond: [{ $gt: ["$amountPiastres", 0] }, "$amountPiastres", 0] },
              },
              totalOut: {
                $sum: {
                  $cond: [{ $lt: ["$amountPiastres", 0] }, { $abs: "$amountPiastres" }, 0],
                },
              },
            },
          },
        ]),
        DailySummary.find({ shopId: shopObjId, isClosed: true })
          .sort({ dateKey: -1 })
          .limit(10)
          .lean(),
      ]);

    const cashInToday = todayEntriesAgg[0]?.totalIn ?? 0;
    const cashOutToday = todayEntriesAgg[0]?.totalOut ?? 0;
    const currentCash = shop?.currentCashPiastres ?? 0;
    const openingCashToday = currentCash - (cashInToday - cashOutToday);

    return NextResponse.json({
      dateKey,
      summary: {
        openingCashTodayPiastres: openingCashToday,
        cashInTodayPiastres: cashInToday,
        cashOutTodayPiastres: cashOutToday,
        expectedCashPiastres: currentCash,
        openingCashShopPiastres: shop?.openingCashPiastres ?? 0,
        todayClosing: todaySummary,
      },
      entries,
      recentClosings,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireShopSession();
    const body = await request.json();
    const parsed = cashAdjustmentSchema.parse(body);

    await connectDB();
    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const userObjId = new mongoose.Types.ObjectId(session.userId);
    const amountPiastres = toPiastres(parsed.amountEgp);
    const signedDelta = parsed.direction === "in" ? amountPiastres : -amountPiastres;
    const entryDate = parsed.entryDate ? new Date(parsed.entryDate) : new Date();
    const dateKey = getDateKey(entryDate);

    const result = await withOptionalTransaction(async (dbSession) => {
      const { entry, balanceAfterPiastres } = await recordCashLedgerEntry({
        shopId: shopObjId,
        entryType: parsed.direction === "in" ? "adjustment_in" : "adjustment_out",
        amountPiastres: signedDelta,
        notes: parsed.notes,
        entryDate,
        createdBy: userObjId,
        createdByName: session.name,
        session: dbSession,
      });

      await upsertDailySummaryDelta({
        shopId: shopObjId,
        dateKey,
        cashInDelta: parsed.direction === "in" ? amountPiastres : 0,
        cashOutDelta: parsed.direction === "out" ? amountPiastres : 0,
        expectedCashAfter: balanceAfterPiastres,
        session: dbSession,
      });

      await logAudit({
        shopId: session.shopId,
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: `cash.adjustment_${parsed.direction}`,
        entityType: "CashLedger",
        entityId: String(entry._id),
        details: { amountPiastres, notes: parsed.notes, balanceAfterPiastres },
        ipAddress: getClientIp(request),
        session: dbSession,
      });

      return { entry, balanceAfterPiastres };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

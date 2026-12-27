import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession, verifyShopPassword } from "@/lib/auth";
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
    await verifyShopPassword(session.shopId, parsed.shopPassword);
    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const userObjId = new mongoose.Types.ObjectId(session.userId);
    const entryDate = parsed.entryDate ? new Date(parsed.entryDate) : new Date();
    const dateKey = getDateKey(entryDate);

    // Direct balance override mode: user only edits the current cash balance
    if (typeof parsed.setBalanceEgp === "number") {
      const targetPiastres = toPiastres(parsed.setBalanceEgp);
      const result = await withOptionalTransaction(async (dbSession) => {
        const shop = await Shop.findById(
          shopObjId,
          "currentCashPiastres",
          dbSession ? { session: dbSession } : {}
        );
        const currentPiastres = shop?.currentCashPiastres ?? 0;
        const signedDelta = targetPiastres - currentPiastres;

        if (signedDelta === 0) {
          return { entry: null, balanceAfterPiastres: currentPiastres };
        }

        const direction = signedDelta > 0 ? "in" : "out";
        const absDelta = Math.abs(signedDelta);

        const { entry, balanceAfterPiastres } = await recordCashLedgerEntry({
          shopId: shopObjId,
          entryType: direction === "in" ? "adjustment_in" : "adjustment_out",
          amountPiastres: signedDelta,
          notes: "تعديل رصيد الكاش يدوياً",
          entryDate,
          createdBy: userObjId,
          createdByName: session.name,
          session: dbSession,
        });

        await upsertDailySummaryDelta({
          shopId: shopObjId,
          dateKey,
          cashInDelta: direction === "in" ? absDelta : 0,
          cashOutDelta: direction === "out" ? absDelta : 0,
          expectedCashAfter: balanceAfterPiastres,
          session: dbSession,
        });

        await logAudit({
          shopId: session.shopId,
          userId: session.userId,
          userName: session.name,
          userRole: session.role,
          action: "cash.set_balance",
          entityType: "CashLedger",
          entityId: String(entry._id),
          details: { previousPiastres: currentPiastres, newPiastres: targetPiastres },
          ipAddress: getClientIp(request),
          session: dbSession,
        });

        return { entry, balanceAfterPiastres };
      });

      return NextResponse.json(result, { status: 201 });
    }

    const direction = parsed.direction ?? "in";
    const amountPiastres = toPiastres(parsed.amountEgp ?? 0);
    const signedDelta = direction === "in" ? amountPiastres : -amountPiastres;
    const notes = parsed.notes?.trim() || "تعديل رصيد الكاش";

    const result = await withOptionalTransaction(async (dbSession) => {
      const { entry, balanceAfterPiastres } = await recordCashLedgerEntry({
        shopId: shopObjId,
        entryType: direction === "in" ? "adjustment_in" : "adjustment_out",
        amountPiastres: signedDelta,
        notes,
        entryDate,
        createdBy: userObjId,
        createdByName: session.name,
        session: dbSession,
      });

      await upsertDailySummaryDelta({
        shopId: shopObjId,
        dateKey,
        cashInDelta: direction === "in" ? amountPiastres : 0,
        cashOutDelta: direction === "out" ? amountPiastres : 0,
        expectedCashAfter: balanceAfterPiastres,
        session: dbSession,
      });

      await logAudit({
        shopId: session.shopId,
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: `cash.adjustment_${direction}`,
        entityType: "CashLedger",
        entityId: String(entry._id),
        details: { amountPiastres, notes, balanceAfterPiastres },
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

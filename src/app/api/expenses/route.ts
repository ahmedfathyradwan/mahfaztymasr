import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB, withOptionalTransaction } from "@/lib/db";
import { DailySummary, Expense } from "@/models";
import { createExpenseSchema } from "@/lib/validation";
import { recordCashLedgerEntry, upsertDailySummaryDelta } from "@/lib/ledger-service";
import { handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";
import { toPiastres } from "@/lib/money";
import { getDateKey, getMonthKey } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const session = await requireShopSession();
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const { searchParams } = new URL(request.url);
    const monthKey = searchParams.get("monthKey") || getMonthKey();
    const todayKey = getDateKey();
    const weekStart = getDateKey(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000));

    const [expenses, dailyProfitAgg, weeklyProfitAgg, monthlyProfitAgg] = await Promise.all([
      Expense.find({ shopId: shopObjId, isVoided: false })
        .sort({ expenseDate: -1, createdAt: -1 })
        .limit(100)
        .lean(),
      DailySummary.aggregate([
        { $match: { shopId: shopObjId, dateKey: todayKey } },
        {
          $group: {
            _id: null,
            commissionPiastres: { $sum: "$commissionPiastres" },
            transactionCostPiastres: { $sum: "$transactionCostPiastres" },
            expensePiastres: { $sum: "$expensePiastres" },
            netProfitPiastres: { $sum: "$netProfitPiastres" },
          },
        },
      ]),
      DailySummary.aggregate([
        { $match: { shopId: shopObjId, dateKey: { $gte: weekStart } } },
        {
          $group: {
            _id: null,
            commissionPiastres: { $sum: "$commissionPiastres" },
            transactionCostPiastres: { $sum: "$transactionCostPiastres" },
            expensePiastres: { $sum: "$expensePiastres" },
            netProfitPiastres: { $sum: "$netProfitPiastres" },
          },
        },
      ]),
      DailySummary.aggregate([
        { $match: { shopId: shopObjId, dateKey: { $regex: `^${monthKey}` } } },
        {
          $group: {
            _id: null,
            commissionPiastres: { $sum: "$commissionPiastres" },
            transactionCostPiastres: { $sum: "$transactionCostPiastres" },
            expensePiastres: { $sum: "$expensePiastres" },
            netProfitPiastres: { $sum: "$netProfitPiastres" },
          },
        },
      ]),
    ]);

    const empty = {
      commissionPiastres: 0,
      transactionCostPiastres: 0,
      expensePiastres: 0,
      netProfitPiastres: 0,
    };

    return NextResponse.json({
      expenses,
      profitSummary: {
        daily: dailyProfitAgg[0] ?? empty,
        weekly: weeklyProfitAgg[0] ?? empty,
        monthly: monthlyProfitAgg[0] ?? empty,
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
    const parsed = createExpenseSchema.parse(body);

    await connectDB();
    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const userObjId = new mongoose.Types.ObjectId(session.userId);
    const amountPiastres = toPiastres(parsed.amountEgp);
    const expenseDate = parsed.expenseDate ? new Date(parsed.expenseDate) : new Date();
    const dateKey = getDateKey(expenseDate);
    const monthKey = getMonthKey(expenseDate);

    const created = await withOptionalTransaction(async (dbSession) => {
      const opts = dbSession ? { session: dbSession } : {};

      const [expense] = await Expense.create(
        [
          {
            shopId: shopObjId,
            title: parsed.title,
            category: parsed.category,
            amountPiastres,
            expenseDate,
            dateKey,
            monthKey,
            notes: parsed.notes,
            deductedFromCash: parsed.deductFromCash,
            createdBy: userObjId,
            createdByName: session.name,
          },
        ],
        opts
      );

      let expectedCashAfter: number | undefined;
      if (parsed.deductFromCash) {
        const cashRes = await recordCashLedgerEntry({
          shopId: shopObjId,
          entryType: "expense",
          amountPiastres: -amountPiastres,
          notes: `مصروف: ${parsed.title}`,
          entryDate: expenseDate,
          createdBy: userObjId,
          createdByName: session.name,
          expenseId: expense._id as mongoose.Types.ObjectId,
          session: dbSession,
        });
        expense.cashLedgerId = cashRes.entry._id as mongoose.Types.ObjectId;
        await expense.save(opts);
        expectedCashAfter = cashRes.balanceAfterPiastres;
      }

      await upsertDailySummaryDelta({
        shopId: shopObjId,
        dateKey,
        expenseDelta: amountPiastres,
        netProfitDelta: -amountPiastres,
        cashOutDelta: parsed.deductFromCash ? amountPiastres : 0,
        expectedCashAfter,
        session: dbSession,
      });

      await logAudit({
        shopId: session.shopId,
        userId: session.userId,
        userName: session.name,
        userRole: session.role,
        action: "expense.create",
        entityType: "Expense",
        entityId: String(expense._id),
        details: { title: parsed.title, category: parsed.category, amountPiastres },
        ipAddress: getClientIp(request),
        session: dbSession,
      });

      return expense.toObject();
    });

    return NextResponse.json({ expense: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

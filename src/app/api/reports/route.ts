import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { CashLedger, DailySummary, Expense, Transaction, Wallet } from "@/models";
import { handleApiError } from "@/lib/api-helpers";
import { getDateKey } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const session = await requireShopSession();
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const { searchParams } = new URL(request.url);
    const todayKey = getDateKey();
    const defaultFrom = getDateKey(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));
    const from = searchParams.get("from") || defaultFrom;
    const to = searchParams.get("to") || todayKey;
    const walletId = searchParams.get("walletId") || "";

    const txFilter: Record<string, unknown> = {
      shopId: shopObjId,
      dateKey: { $gte: from, $lte: to },
      type: { $ne: "reversal" },
      status: "completed",
    };

    if (walletId && mongoose.isValidObjectId(walletId)) {
      txFilter.walletId = new mongoose.Types.ObjectId(walletId);
    }

    const [
      transactions,
      expenses,
      dailySummaries,
      wallets,
      cashEntries,
    ] = await Promise.all([
      Transaction.find(txFilter)
        .sort({ transactionDate: -1 })
        .populate("walletId", "displayName providerNameAr providerCode color")
        .populate("destinationWalletId", "displayName providerNameAr")
        .lean(),
      Expense.find({
        shopId: shopObjId,
        dateKey: { $gte: from, $lte: to },
        isVoided: false,
      })
        .sort({ expenseDate: -1 })
        .lean(),
      DailySummary.find({
        shopId: shopObjId,
        dateKey: { $gte: from, $lte: to },
      })
        .sort({ dateKey: -1 })
        .lean(),
      Wallet.find({ shopId: shopObjId }).sort({ createdAt: 1 }).lean(),
      CashLedger.find({
        shopId: shopObjId,
        dateKey: { $gte: from, $lte: to },
      })
        .sort({ entryDate: -1 })
        .limit(200)
        .lean(),
    ]);

    const totalVolumePiastres = transactions.reduce((s, t) => s + t.amountPiastres, 0);
    const totalCommissionPiastres = transactions.reduce((s, t) => s + t.commissionPiastres, 0);
    const totalCostPiastres = transactions.reduce((s, t) => s + t.transactionCostPiastres, 0);
    const totalExpensePiastres = expenses.reduce((s, e) => s + e.amountPiastres, 0);
    const netProfitPiastres =
      totalCommissionPiastres - totalCostPiastres - totalExpensePiastres;

    // Wallet breakdown
    const walletBreakdownMap = new Map<
      string,
      {
        walletId: string;
        displayName: string;
        providerNameAr: string;
        color: string;
        currentBalancePiastres: number;
        count: number;
        volumePiastres: number;
        commissionPiastres: number;
      }
    >();

    for (const w of wallets) {
      walletBreakdownMap.set(String(w._id), {
        walletId: String(w._id),
        displayName: w.displayName,
        providerNameAr: w.providerNameAr,
        color: w.color,
        currentBalancePiastres: w.currentBalancePiastres,
        count: 0,
        volumePiastres: 0,
        commissionPiastres: 0,
      });
    }

    for (const t of transactions) {
      const wRef = t.walletId as unknown as { _id?: mongoose.Types.ObjectId } | mongoose.Types.ObjectId;
      const wId = wRef && typeof wRef === "object" && "_id" in wRef ? String(wRef._id) : String(wRef);
      const entry = walletBreakdownMap.get(wId);
      if (entry) {
        entry.count += 1;
        entry.volumePiastres += t.amountPiastres;
        entry.commissionPiastres += t.commissionPiastres;
      }
    }

    return NextResponse.json({
      range: { from, to },
      totals: {
        transactionCount: transactions.length,
        totalVolumePiastres,
        totalCommissionPiastres,
        totalCostPiastres,
        totalExpensePiastres,
        netProfitPiastres,
      },
      walletBreakdown: Array.from(walletBreakdownMap.values()),
      dailySummaries,
      transactions,
      expenses,
      cashEntries,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

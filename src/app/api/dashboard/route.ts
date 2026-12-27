import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import {
  DailySummary,
  Expense,
  Shop,
  Transaction,
  Wallet,
  WalletCycle,
} from "@/models";
import { handleApiError } from "@/lib/api-helpers";
import { getDateKey, getMonthKey } from "@/lib/utils";

export async function GET() {
  try {
    const session = await requireShopSession();
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const now = new Date();
    const todayKey = getDateKey(now);
    const monthKey = getMonthKey(now);

    // Date keys for last 7 days & last 30 days
    const last7Keys: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      last7Keys.push(getDateKey(d));
    }

    const last30Start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
    const last30StartKey = getDateKey(last30Start);

    const [shop, wallets, cycles, recentTransactions, todayTxAgg, todayExpAgg, summaries30] =
      await Promise.all([
        Shop.findById(shopObjId).lean(),
        Wallet.find({ shopId: shopObjId }).sort({ createdAt: 1 }).lean(),
        WalletCycle.find({ shopId: shopObjId, monthKey }).lean(),
        Transaction.find({ shopId: shopObjId })
          .sort({ transactionDate: -1 })
          .limit(8)
          .populate("walletId", "displayName providerNameAr providerCode color secondaryColor")
          .populate("destinationWalletId", "displayName providerNameAr providerCode color")
          .lean(),
        Transaction.aggregate([
          {
            $match: {
              shopId: shopObjId,
              dateKey: todayKey,
              status: "completed",
              type: { $ne: "reversal" },
            },
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              volumePiastres: { $sum: "$amountPiastres" },
              commissionPiastres: { $sum: "$commissionPiastres" },
              costPiastres: { $sum: "$transactionCostPiastres" },
            },
          },
        ]),
        Expense.aggregate([
          {
            $match: {
              shopId: shopObjId,
              dateKey: todayKey,
              isVoided: false,
            },
          },
          { $group: { _id: null, total: { $sum: "$amountPiastres" } } },
        ]),
        DailySummary.find({
          shopId: shopObjId,
          dateKey: { $gte: last30StartKey },
        })
          .sort({ dateKey: 1 })
          .lean(),
      ]);

    const cycleMap = new Map(cycles.map((c) => [String(c.walletId), c]));

    const walletCards = wallets.map((w) => {
      const cycle = cycleMap.get(String(w._id));
      const usedPiastres = cycle?.usedPiastres ?? 0;
      const limitPiastres = w.monthlyLimitPiastres;
      const remainingPiastres = Math.max(0, limitPiastres - usedPiastres);
      const usagePercent =
        limitPiastres > 0 ? Math.min(100, Math.round((usedPiastres / limitPiastres) * 100)) : 0;
      const isLowBalance = w.status === "active" && w.currentBalancePiastres <= w.lowBalanceThresholdPiastres;
      const isNearLimit =
        w.status === "active" &&
        limitPiastres > 0 &&
        usagePercent >= (shop?.settings?.limitAlertPercent ?? 80);

      return {
        _id: String(w._id),
        providerCode: w.providerCode,
        providerNameAr: w.providerNameAr,
        displayName: w.displayName,
        phoneNumber: w.phoneNumber,
        currentBalancePiastres: w.currentBalancePiastres,
        openingBalancePiastres: w.openingBalancePiastres,
        monthlyLimitPiastres: limitPiastres,
        usedPiastres,
        remainingPiastres,
        usagePercent,
        lowBalanceThresholdPiastres: w.lowBalanceThresholdPiastres,
        isLowBalance,
        isNearLimit,
        color: w.color,
        secondaryColor: w.secondaryColor,
        status: w.status,
      };
    });

    const totalWalletBalancePiastres = wallets
      .filter((w) => w.status === "active")
      .reduce((sum, w) => sum + w.currentBalancePiastres, 0);
    const totalCashPiastres = shop?.currentCashPiastres ?? 0;
    const totalLiquidityPiastres = totalWalletBalancePiastres + totalCashPiastres;

    const todayCommission = todayTxAgg[0]?.commissionPiastres ?? 0;
    const todayCost = todayTxAgg[0]?.costPiastres ?? 0;
    const todayExpenses = todayExpAgg[0]?.total ?? 0;
    const todayNetProfit = todayCommission - todayCost - todayExpenses;

    // Build chart series
    const summaryMap = new Map(summaries30.map((s) => [s.dateKey, s]));

    const dailyChart = last7Keys.map((dk) => {
      const s = summaryMap.get(dk);
      return {
        dateKey: dk,
        label: dk.slice(5),
        commission: (s?.commissionPiastres ?? 0) / 100,
        expenses: (s?.expensePiastres ?? 0) / 100,
        netProfit: (s?.netProfitPiastres ?? 0) / 100,
        volume: (s?.volumePiastres ?? 0) / 100,
      };
    });

    // Weekly buckets (last 4 weeks)
    const weeklyChart: { label: string; netProfit: number; commission: number; volume: number }[] = [];
    for (let w = 3; w >= 0; w--) {
      let netProfit = 0;
      let commission = 0;
      let volume = 0;
      for (let d = 0; d < 7; d++) {
        const idx = w * 7 + d;
        const dt = new Date(now.getTime() - idx * 24 * 60 * 60 * 1000);
        const s = summaryMap.get(getDateKey(dt));
        if (s) {
          netProfit += s.netProfitPiastres;
          commission += s.commissionPiastres;
          volume += s.volumePiastres;
        }
      }
      weeklyChart.push({
        label: w === 0 ? "هذا الأسبوع" : `قبل ${w} أسبوع`,
        netProfit: netProfit / 100,
        commission: commission / 100,
        volume: volume / 100,
      });
    }

    // Monthly series (last 6 months aggregated from DailySummary)
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const sixMonthStartKey = getDateKey(sixMonthsAgo);
    const monthlyAgg = await DailySummary.aggregate([
      { $match: { shopId: shopObjId, dateKey: { $gte: sixMonthStartKey } } },
      {
        $group: {
          _id: { $substr: ["$dateKey", 0, 7] },
          netProfitPiastres: { $sum: "$netProfitPiastres" },
          commissionPiastres: { $sum: "$commissionPiastres" },
          expensePiastres: { $sum: "$expensePiastres" },
          volumePiastres: { $sum: "$volumePiastres" },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthlyMap = new Map(monthlyAgg.map((m) => [m._id, m]));
    const monthlyChart = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = getMonthKey(dt);
      const m = monthlyMap.get(mk);
      monthlyChart.push({
        monthKey: mk,
        label: mk,
        netProfit: (m?.netProfitPiastres ?? 0) / 100,
        commission: (m?.commissionPiastres ?? 0) / 100,
        expenses: (m?.expensePiastres ?? 0) / 100,
        volume: (m?.volumePiastres ?? 0) / 100,
      });
    }

    const alerts = walletCards
      .filter((w) => w.isLowBalance || w.isNearLimit)
      .map((w) => ({
        walletId: w._id,
        walletName: w.displayName,
        providerNameAr: w.providerNameAr,
        color: w.color,
        type: w.isLowBalance ? "low_balance" : "near_limit",
        message: w.isLowBalance
          ? `رصيد منخفض (${(w.currentBalancePiastres / 100).toFixed(2)} ج.م)`
          : `اقتربت من الحد الشهري (${w.usagePercent}%)`,
      }));

    return NextResponse.json({
      shop: {
        name: shop?.name ?? "",
        currentCashPiastres: totalCashPiastres,
      },
      todayKey,
      monthKey,
      summary: {
        totalWalletBalancePiastres,
        totalCashPiastres,
        totalLiquidityPiastres,
        todayTransactionCount: todayTxAgg[0]?.count ?? 0,
        todayVolumePiastres: todayTxAgg[0]?.volumePiastres ?? 0,
        todayCommissionPiastres: todayCommission,
        todayExpensePiastres: todayExpenses,
        todayNetProfitPiastres: todayNetProfit,
      },
      wallets: walletCards,
      recentTransactions,
      charts: {
        daily: dailyChart,
        weekly: weeklyChart,
        monthly: monthlyChart,
      },
      alerts,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

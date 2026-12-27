import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { AuditLog, Shop, Subscription, Transaction, User, Wallet } from "@/models";
import { handleApiError } from "@/lib/api-helpers";
import { getMonthKey } from "@/lib/utils";

export async function GET() {
  try {
    await requireSuperAdmin();
    await connectDB();

    const monthKey = getMonthKey();
    const now = new Date();
    const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      totalShops,
      activeShops,
      suspendedShops,
      totalUsers,
      totalWallets,
      expiringSoonSubs,
      monthlyTxAgg,
      recentLogs,
    ] = await Promise.all([
      Shop.countDocuments(),
      Shop.countDocuments({ status: "active" }),
      Shop.countDocuments({ status: "suspended" }),
      User.countDocuments({ role: { $ne: "super_admin" } }),
      Wallet.countDocuments(),
      Subscription.countDocuments({
        status: "active",
        endDate: { $gte: now, $lte: inSevenDays },
      }),
      Transaction.aggregate([
        { $match: { monthKey, status: "completed", type: { $ne: "reversal" } } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            volumePiastres: { $sum: "$amountPiastres" },
          },
        },
      ]),
      AuditLog.find().sort({ createdAt: -1 }).limit(15).lean(),
    ]);

    return NextResponse.json({
      stats: {
        totalShops,
        activeShops,
        suspendedShops,
        totalUsers,
        totalWallets,
        expiringSoonSubs,
        monthlyTransactions: monthlyTxAgg[0]?.count ?? 0,
        monthlyVolumePiastres: monthlyTxAgg[0]?.volumePiastres ?? 0,
      },
      recentLogs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Wallet, WalletCycle, WalletProvider } from "@/models";
import { ensureSystemProviders } from "@/lib/providers";
import { createWalletSchema } from "@/lib/validation";
import { AppError, handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";
import { toPiastres } from "@/lib/money";
import { getMonthKey } from "@/lib/utils";
import { DEFAULT_LIMIT_COUNT_TYPES } from "@/lib/constants";

export async function GET() {
  try {
    const session = await requireShopSession();
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const monthKey = getMonthKey();

    const [wallets, cycles] = await Promise.all([
      Wallet.find({ shopId: shopObjId }).sort({ createdAt: 1 }).lean(),
      WalletCycle.find({ shopId: shopObjId, monthKey }).lean(),
    ]);

    const cycleMap = new Map(cycles.map((c) => [String(c.walletId), c]));

    const result = wallets.map((w) => {
      const cycle = cycleMap.get(String(w._id));
      const usedPiastres = cycle?.usedPiastres ?? 0;
      const remainingPiastres = Math.max(0, w.monthlyLimitPiastres - usedPiastres);
      const usagePercent =
        w.monthlyLimitPiastres > 0
          ? Math.min(100, Math.round((usedPiastres / w.monthlyLimitPiastres) * 100))
          : 0;

      return {
        ...w,
        currentCycle: {
          monthKey,
          usedPiastres,
          usedWithdrawPiastres: cycle?.usedWithdrawPiastres ?? 0,
          usedDepositPiastres: cycle?.usedDepositPiastres ?? 0,
          usedTransferPiastres: cycle?.usedTransferPiastres ?? 0,
          remainingPiastres,
          usagePercent,
          transactionCount: cycle?.transactionCount ?? 0,
        },
      };
    });

    return NextResponse.json({ wallets: result, monthKey });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireShopSession();
    const body = await request.json();
    const parsed = createWalletSchema.parse(body);

    await connectDB();
    await ensureSystemProviders();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const provider = await WalletProvider.findOne({
      code: parsed.providerCode.toLowerCase(),
      $or: [{ shopId: null }, { shopId: shopObjId }],
    }).lean();

    if (!provider) {
      throw new AppError("مزود المحفظة غير موجود", 404);
    }

    const openingBalancePiastres = toPiastres(parsed.openingBalanceEgp);
    const monthlyLimitPiastres =
      parsed.monthlyLimitEgp > 0
        ? toPiastres(parsed.monthlyLimitEgp)
        : provider.defaultMonthlyLimitPiastres;

    const wallet = await Wallet.create({
      shopId: shopObjId,
      providerCode: provider.code,
      providerNameAr: provider.nameAr,
      displayName: parsed.displayName,
      phoneNumber: parsed.phoneNumber,
      openingBalancePiastres,
      currentBalancePiastres: openingBalancePiastres,
      monthlyLimitPiastres,
      withdrawLimitPiastres: toPiastres(parsed.withdrawLimitEgp ?? 0),
      depositLimitPiastres: toPiastres(parsed.depositLimitEgp ?? 0),
      transferLimitPiastres: toPiastres(parsed.transferLimitEgp ?? 0),
      lowBalanceThresholdPiastres: toPiastres(parsed.lowBalanceThresholdEgp ?? 1000),
      limitCountTypes: parsed.limitCountTypes?.length
        ? parsed.limitCountTypes
        : [...DEFAULT_LIMIT_COUNT_TYPES],
      color: provider.color,
      secondaryColor: provider.secondaryColor,
      status: "active",
    });

    const monthKey = getMonthKey();
    await WalletCycle.create({
      shopId: shopObjId,
      walletId: wallet._id,
      monthKey,
      limitPiastres: monthlyLimitPiastres,
      openingBalancePiastres,
      closingBalancePiastres: openingBalancePiastres,
    });

    await logAudit({
      shopId: session.shopId,
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "wallet.create",
      entityType: "Wallet",
      entityId: String(wallet._id),
      details: {
        displayName: wallet.displayName,
        providerCode: wallet.providerCode,
        openingBalancePiastres,
      },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ wallet }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession, verifyShopPassword } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Transaction, Wallet, WalletCycle } from "@/models";
import { updateWalletSchema } from "@/lib/validation";
import { AppError, handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";
import { toPiastres } from "@/lib/money";
import { getMonthKey } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireShopSession();
    const { id } = await context.params;
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const wallet = await Wallet.findOne({ _id: id, shopId: shopObjId }).lean();
    if (!wallet) throw new AppError("المحفظة غير موجودة", 404);

    const [cycles, transactions] = await Promise.all([
      WalletCycle.find({ walletId: wallet._id, shopId: shopObjId })
        .sort({ monthKey: -1 })
        .limit(12)
        .lean(),
      Transaction.find({
        shopId: shopObjId,
        $or: [{ walletId: wallet._id }, { destinationWalletId: wallet._id }],
      })
        .sort({ transactionDate: -1 })
        .limit(50)
        .lean(),
    ]);

    return NextResponse.json({ wallet, cycles, transactions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireShopSession();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateWalletSchema.parse(body);

    await connectDB();
    const shopObjId = new mongoose.Types.ObjectId(session.shopId);

    const wallet = await Wallet.findOne({ _id: id, shopId: shopObjId });
    if (!wallet) throw new AppError("المحفظة غير موجودة", 404);

    if (parsed.displayName !== undefined) wallet.displayName = parsed.displayName;
    if (parsed.phoneNumber !== undefined) wallet.phoneNumber = parsed.phoneNumber;

    let previousBalancePiastres: number | undefined;
    if (parsed.currentBalanceEgp !== undefined) {
      const targetBalancePiastres = toPiastres(parsed.currentBalanceEgp);
      if (targetBalancePiastres !== wallet.currentBalancePiastres) {
        await verifyShopPassword(session.shopId, parsed.shopPassword);
        previousBalancePiastres = wallet.currentBalancePiastres;
        wallet.currentBalancePiastres = targetBalancePiastres;
      }
    }
    if (parsed.monthlyLimitEgp !== undefined) {
      wallet.monthlyLimitPiastres = toPiastres(parsed.monthlyLimitEgp);
      await WalletCycle.updateOne(
        { walletId: wallet._id, monthKey: getMonthKey() },
        { $set: { limitPiastres: wallet.monthlyLimitPiastres } }
      );
    }
    if (parsed.withdrawLimitEgp !== undefined) {
      wallet.withdrawLimitPiastres = toPiastres(parsed.withdrawLimitEgp);
    }
    if (parsed.depositLimitEgp !== undefined) {
      wallet.depositLimitPiastres = toPiastres(parsed.depositLimitEgp);
    }
    if (parsed.transferLimitEgp !== undefined) {
      wallet.transferLimitPiastres = toPiastres(parsed.transferLimitEgp);
    }
    if (parsed.lowBalanceThresholdEgp !== undefined) {
      wallet.lowBalanceThresholdPiastres = toPiastres(parsed.lowBalanceThresholdEgp);
    }
    if (parsed.limitCountTypes !== undefined) {
      wallet.limitCountTypes = parsed.limitCountTypes;
    }
    if (parsed.status !== undefined) wallet.status = parsed.status;

    await wallet.save();

    await logAudit({
      shopId: session.shopId,
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "wallet.update",
      entityType: "Wallet",
      entityId: String(wallet._id),
      details: {
        displayName: parsed.displayName,
        phoneNumber: parsed.phoneNumber,
        monthlyLimitEgp: parsed.monthlyLimitEgp,
        ...(previousBalancePiastres !== undefined
          ? {
              previousBalancePiastres,
              newBalancePiastres: wallet.currentBalancePiastres,
            }
          : {}),
      },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ wallet });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireShopSession();
    const { id } = await context.params;
    await connectDB();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const wallet = await Wallet.findOne({ _id: id, shopId: shopObjId });
    if (!wallet) throw new AppError("المحفظة غير موجودة", 404);

    await WalletCycle.deleteMany({ walletId: wallet._id, shopId: shopObjId });
    await Wallet.deleteOne({ _id: wallet._id, shopId: shopObjId });

    await logAudit({
      shopId: session.shopId,
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "wallet.delete",
      entityType: "Wallet",
      entityId: String(wallet._id),
      details: {
        displayName: wallet.displayName,
        providerCode: wallet.providerCode,
        balanceAtDeletePiastres: wallet.currentBalancePiastres,
      },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, message: "تم حذف المحفظة بنجاح" });
  } catch (error) {
    return handleApiError(error);
  }
}

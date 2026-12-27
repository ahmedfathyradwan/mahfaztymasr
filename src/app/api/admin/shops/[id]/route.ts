import { NextResponse } from "next/server";
import { hashPassword, requireSuperAdmin } from "@/lib/auth";
import { connectDB, withOptionalTransaction } from "@/lib/db";
import {
  AuditLog,
  CashLedger,
  CommissionRule,
  DailySummary,
  Expense,
  Shop,
  Subscription,
  Transaction,
  User,
  Wallet,
  WalletCycle,
  WalletProvider,
} from "@/models";
import { updateShopSchema } from "@/lib/validation";
import { AppError, handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";
import { toPiastres } from "@/lib/money";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateShopSchema.parse(body);

    await connectDB();

    const shop = await Shop.findById(id);
    if (!shop) {
      throw new AppError("المحل غير موجود", 404);
    }

    if (parsed.name !== undefined) shop.name = parsed.name;
    if (parsed.ownerName !== undefined) shop.ownerName = parsed.ownerName;
    if (parsed.phone !== undefined) shop.phone = parsed.phone;
    if (parsed.address !== undefined) shop.address = parsed.address;
    if (parsed.status !== undefined) shop.status = parsed.status;
    if (parsed.lowBalanceThresholdEgp !== undefined) {
      shop.lowBalanceThresholdPiastres = toPiastres(parsed.lowBalanceThresholdEgp);
    }
    await shop.save();

    if (parsed.status !== undefined) {
      await User.updateMany(
        { shopId: shop._id },
        { $set: { isActive: parsed.status === "active" } }
      );
    }

    if (parsed.newPassword) {
      const passwordHash = await hashPassword(parsed.newPassword);
      await User.updateOne(
        { shopId: shop._id, role: "shop_owner" },
        { $set: { passwordHash } }
      );
    }

    if (
      parsed.planName !== undefined ||
      parsed.priceEgp !== undefined ||
      parsed.endDate !== undefined ||
      parsed.subscriptionStatus !== undefined ||
      parsed.maxWallets !== undefined
    ) {
      const sub = shop.subscriptionId
        ? await Subscription.findById(shop.subscriptionId)
        : await Subscription.findOne({ shopId: shop._id }).sort({ createdAt: -1 });

      if (sub) {
        if (parsed.planName !== undefined) sub.planName = parsed.planName;
        if (parsed.priceEgp !== undefined) sub.pricePiastres = toPiastres(parsed.priceEgp);
        if (parsed.endDate !== undefined) sub.endDate = new Date(parsed.endDate);
        if (parsed.subscriptionStatus !== undefined) sub.status = parsed.subscriptionStatus;
        if (parsed.maxWallets !== undefined) sub.maxWallets = parsed.maxWallets;
        await sub.save();
      }
    }

    await logAudit({
      shopId: String(shop._id),
      userId: admin.userId,
      userName: admin.name,
      userRole: admin.role,
      action: parsed.newPassword ? "admin.shop.reset_password" : "admin.shop.update",
      entityType: "Shop",
      entityId: String(shop._id),
      details: {
        status: parsed.status,
        planName: parsed.planName,
        subscriptionStatus: parsed.subscriptionStatus,
        passwordReset: Boolean(parsed.newPassword),
      },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ shop: shop.toObject() });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await context.params;
    await connectDB();

    const shop = await Shop.findById(id).lean();
    if (!shop) {
      throw new AppError("المحل غير موجود", 404);
    }

    await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      const filter = { shopId: shop._id };

      // MongoDB sessions do not allow concurrent operations via Promise.all inside a transaction
      await Transaction.deleteMany(filter, opts);
      await CashLedger.deleteMany(filter, opts);
      await DailySummary.deleteMany(filter, opts);
      await Expense.deleteMany(filter, opts);
      await CommissionRule.deleteMany(filter, opts);
      await WalletCycle.deleteMany(filter, opts);
      await Wallet.deleteMany(filter, opts);
      await WalletProvider.deleteMany(filter, opts);
      await Subscription.deleteMany(filter, opts);
      await User.deleteMany({ shopId: shop._id, role: { $ne: "super_admin" } }, opts);
      await AuditLog.deleteMany(filter, opts);

      await Shop.deleteOne({ _id: shop._id }, opts);

      await logAudit({
        shopId: null,
        userId: admin.userId,
        userName: admin.name,
        userRole: admin.role,
        action: "admin.shop.delete",
        entityType: "Shop",
        entityId: String(shop._id),
        details: {
          shopName: shop.name,
          ownerName: shop.ownerName,
        },
        ipAddress: getClientIp(request),
        session,
      });
    });

    return NextResponse.json({ success: true, message: "تم حذف حساب المحل وجميع بياناته بنجاح" });
  } catch (error) {
    return handleApiError(error);
  }
}

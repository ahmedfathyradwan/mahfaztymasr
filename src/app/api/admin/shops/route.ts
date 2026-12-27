import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireSuperAdmin, hashPassword } from "@/lib/auth";
import { connectDB, withOptionalTransaction } from "@/lib/db";
import { CashLedger, Shop, Subscription, Transaction, User, Wallet } from "@/models";
import { createShopSchema } from "@/lib/validation";
import { AppError, handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";
import { toPiastres } from "@/lib/money";
import { getDateKey } from "@/lib/utils";

function slugifyShop(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "shop"}-${suffix}`;
}

export async function GET(request: Request) {
  try {
    await requireSuperAdmin();
    await connectDB();

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") ?? "").trim();
    const status = searchParams.get("status") ?? "";

    const filter: Record<string, unknown> = {};
    if (status === "active" || status === "suspended") {
      filter.status = status;
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { ownerName: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }

    const shops = await Shop.find(filter).sort({ createdAt: -1 }).lean();
    const shopIds = shops.map((s) => s._id);

    const [owners, subscriptions, walletCounts, txCounts] = await Promise.all([
      User.find({ shopId: { $in: shopIds }, role: "shop_owner" })
        .select("shopId username name isActive lastLoginAt")
        .lean(),
      Subscription.find({ shopId: { $in: shopIds } }).sort({ createdAt: -1 }).lean(),
      Wallet.aggregate([
        { $match: { shopId: { $in: shopIds } } },
        { $group: { _id: "$shopId", count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        { $match: { shopId: { $in: shopIds }, type: { $ne: "reversal" }, status: "completed" } },
        { $group: { _id: "$shopId", count: { $sum: 1 } } },
      ]),
    ]);

    const ownerMap = new Map(owners.map((o) => [String(o.shopId), o]));
    const subMap = new Map<string, (typeof subscriptions)[number]>();
    for (const sub of subscriptions) {
      const key = String(sub.shopId);
      if (!subMap.has(key)) subMap.set(key, sub);
    }
    const walletCountMap = new Map(walletCounts.map((w) => [String(w._id), w.count]));
    const txCountMap = new Map(txCounts.map((t) => [String(t._id), t.count]));

    const result = shops.map((s) => {
      const id = String(s._id);
      return {
        ...s,
        owner: ownerMap.get(id) ?? null,
        subscription: subMap.get(id) ?? null,
        walletCount: walletCountMap.get(id) ?? 0,
        transactionCount: txCountMap.get(id) ?? 0,
      };
    });

    return NextResponse.json({ shops: result });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const parsed = createShopSchema.parse(body);

    await connectDB();
    const normalizedUsername = parsed.username.toLowerCase();

    const existingUser = await User.findOne({ username: normalizedUsername }).lean();
    if (existingUser) {
      throw new AppError("اسم المستخدم مستخدم بالفعل", 409);
    }

    const passwordHash = await hashPassword(parsed.password);
    const openingCashPiastres = toPiastres(parsed.openingCashEgp);
    const pricePiastres = toPiastres(parsed.priceEgp);
    const now = new Date();
    const endDate = new Date(now.getTime() + parsed.subscriptionDays * 24 * 60 * 60 * 1000);

    const created = await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};

      const [shop] = await Shop.create(
        [
          {
            name: parsed.name,
            slug: slugifyShop(parsed.name),
            ownerName: parsed.ownerName,
            phone: parsed.phone,
            address: parsed.address,
            status: "active",
            openingCashPiastres,
            currentCashPiastres: openingCashPiastres,
            lowBalanceThresholdPiastres: 1000 * 100,
          },
        ],
        opts
      );

      const [sub] = await Subscription.create(
        [
          {
            shopId: shop._id,
            planName: parsed.planName,
            pricePiastres,
            startDate: now,
            endDate,
            status: "active",
            maxWallets: parsed.maxWallets,
          },
        ],
        opts
      );

      shop.subscriptionId = sub._id as mongoose.Types.ObjectId;
      await shop.save(opts);

      const [owner] = await User.create(
        [
          {
            name: parsed.ownerName,
            username: normalizedUsername,
            passwordHash,
            role: "shop_owner",
            shopId: shop._id,
            isActive: true,
          },
        ],
        opts
      );

      if (openingCashPiastres > 0) {
        await CashLedger.create(
          [
            {
              shopId: shop._id,
              entryType: "opening",
              amountPiastres: openingCashPiastres,
              balanceAfterPiastres: openingCashPiastres,
              notes: "رصيد نقدي افتتاحي عند إنشاء المحل",
              entryDate: now,
              dateKey: getDateKey(now),
              createdBy: new mongoose.Types.ObjectId(admin.userId),
              createdByName: admin.name,
            },
          ],
          opts
        );
      }

      await logAudit({
        shopId: String(shop._id),
        userId: admin.userId,
        userName: admin.name,
        userRole: admin.role,
        action: "admin.shop.create",
        entityType: "Shop",
        entityId: String(shop._id),
        details: {
          shopName: shop.name,
          username: normalizedUsername,
          planName: parsed.planName,
        },
        ipAddress: getClientIp(request),
        session,
      });

      return { shop: shop.toObject(), owner: { _id: owner._id, username: owner.username, name: owner.name }, subscription: sub.toObject() };
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

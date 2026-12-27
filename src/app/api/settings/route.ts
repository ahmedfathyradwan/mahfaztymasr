import { NextResponse } from "next/server";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Shop, Subscription } from "@/models";
import { updateShopSettingsSchema } from "@/lib/validation";
import { AppError, handleApiError } from "@/lib/api-helpers";
import { toPiastres } from "@/lib/money";

export async function GET() {
  try {
    const session = await requireShopSession();
    await connectDB();

    const shop = await Shop.findById(session.shopId).lean();
    if (!shop) throw new AppError("المحل غير موجود", 404);

    const subscription = shop.subscriptionId
      ? await Subscription.findById(shop.subscriptionId).lean()
      : null;

    return NextResponse.json({ shop, subscription });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireShopSession();
    const body = await request.json();
    const parsed = updateShopSettingsSchema.parse(body);

    await connectDB();
    const shop = await Shop.findById(session.shopId);
    if (!shop) throw new AppError("المحل غير موجود", 404);

    if (parsed.name !== undefined) shop.name = parsed.name;
    if (parsed.phone !== undefined) shop.phone = parsed.phone;
    if (parsed.address !== undefined) shop.address = parsed.address;
    if (parsed.lowBalanceThresholdEgp !== undefined) {
      shop.lowBalanceThresholdPiastres = toPiastres(parsed.lowBalanceThresholdEgp);
    }

    await shop.save();
    return NextResponse.json({ shop });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireShopSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { WalletProvider } from "@/models";
import { ensureSystemProviders } from "@/lib/providers";
import { createProviderSchema } from "@/lib/validation";
import { handleApiError } from "@/lib/api-helpers";
import { toPiastres } from "@/lib/money";

export async function GET() {
  try {
    const session = await requireShopSession();
    await connectDB();
    await ensureSystemProviders();

    const shopObjId = new mongoose.Types.ObjectId(session.shopId);
    const providers = await WalletProvider.find({
      $or: [{ shopId: null }, { shopId: shopObjId }],
      isActive: true,
    })
      .sort({ isSystem: -1, createdAt: 1 })
      .lean();

    return NextResponse.json({ providers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireShopSession();
    const body = await request.json();
    const parsed = createProviderSchema.parse(body);

    await connectDB();
    const code =
      (parsed.nameEn || parsed.nameAr)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") || `custom_${Date.now()}`;

    const provider = await WalletProvider.create({
      shopId: new mongoose.Types.ObjectId(session.shopId),
      code: `${code}_${Math.random().toString(36).slice(2, 6)}`,
      nameAr: parsed.nameAr,
      nameEn: parsed.nameEn || parsed.nameAr,
      color: parsed.color,
      secondaryColor: parsed.secondaryColor || parsed.color,
      isSystem: false,
      isActive: true,
      defaultMonthlyLimitPiastres: toPiastres(parsed.defaultMonthlyLimitEgp),
    });

    return NextResponse.json({ provider }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

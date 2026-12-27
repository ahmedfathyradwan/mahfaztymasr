import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Shop, Subscription, User } from "@/models";
import {
  attachSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { handleApiError, AppError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password } = loginSchema.parse(body);

    await connectDB();

    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      throw new AppError("اسم المستخدم أو كلمة المرور غير صحيحة", 401);
    }

    if (!user.isActive) {
      throw new AppError("هذا الحساب معطّل، يرجى التواصل مع مدير النظام", 403);
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw new AppError("اسم المستخدم أو كلمة المرور غير صحيحة", 401);
    }

    let shopName: string | null = null;
    if (user.role !== "super_admin") {
      if (!user.shopId) {
        throw new AppError("الحساب غير مرتبط بأي محل", 403);
      }
      const shop = await Shop.findById(user.shopId);
      if (!shop || shop.status !== "active") {
        throw new AppError("تم إيقاف حساب المحل مؤقتاً، يرجى التواصل مع الإدارة", 403);
      }

      if (shop.subscriptionId) {
        const sub = await Subscription.findById(shop.subscriptionId).lean();
        if (sub && sub.status === "cancelled") {
          throw new AppError("تم إلغاء اشتراك المحل، يرجى التواصل مع الإدارة", 403);
        }
        if (sub && sub.endDate && new Date(sub.endDate) < new Date()) {
          throw new AppError("انتهت صلاحية اشتراك المحل، يرجى التجديد مع الإدارة", 403);
        }
      }

      shopName = shop.name;
    }

    user.lastLoginAt = new Date();
    await user.save();

    const sessionPayload = {
      userId: String(user._id),
      username: user.username,
      name: user.name,
      role: user.role,
      shopId: user.shopId ? String(user.shopId) : null,
      shopName,
    };

    const token = await signSessionToken(sessionPayload);

    await logAudit({
      shopId: sessionPayload.shopId,
      userId: sessionPayload.userId,
      userName: sessionPayload.name,
      userRole: sessionPayload.role,
      action: "auth.login",
      entityType: "User",
      entityId: sessionPayload.userId,
      ipAddress: getClientIp(request),
    });

    const response = NextResponse.json({
      user: sessionPayload,
      redirectTo: user.role === "super_admin" ? "/admin" : "/dashboard",
    });

    attachSessionCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

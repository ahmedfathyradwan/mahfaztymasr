import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/models";
import { hashPassword, requireAuth, verifyPassword } from "@/lib/auth";
import { changePasswordSchema } from "@/lib/validation";
import { AppError, handleApiError } from "@/lib/api-helpers";
import { getClientIp, logAudit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const session = await requireAuth();
    const body = await request.json();
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);

    await connectDB();
    const user = await User.findById(session.userId);
    if (!user) throw new AppError("المستخدم غير موجود", 404);

    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError("كلمة المرور الحالية غير صحيحة", 400);
    }

    user.passwordHash = await hashPassword(newPassword);
    user.mustChangePassword = false;
    await user.save();

    await logAudit({
      shopId: session.shopId,
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "auth.change_password",
      entityType: "User",
      entityId: session.userId,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, message: "تم تغيير كلمة المرور بنجاح" });
  } catch (error) {
    return handleApiError(error);
  }
}

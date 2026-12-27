import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const session = await getSession();
  if (session) {
    await logAudit({
      shopId: session.shopId,
      userId: session.userId,
      userName: session.name,
      userRole: session.role,
      action: "auth.logout",
      entityType: "User",
      entityId: session.userId,
      ipAddress: getClientIp(request),
    }).catch(() => {});
  }

  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
}

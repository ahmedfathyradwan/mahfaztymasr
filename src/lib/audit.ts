import mongoose from "mongoose";
import { AuditLog } from "@/models";
import type { UserRole } from "@/lib/constants";

export async function logAudit(params: {
  shopId: string | null;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  session?: mongoose.ClientSession | null;
}): Promise<void> {
  const doc = {
    shopId: params.shopId ? new mongoose.Types.ObjectId(params.shopId) : null,
    userId: new mongoose.Types.ObjectId(params.userId),
    userName: params.userName,
    userRole: params.userRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId ?? "",
    details: params.details ?? {},
    ipAddress: params.ipAddress ?? "",
  };

  if (params.session) {
    await AuditLog.create([doc], { session: params.session });
  } else {
    await AuditLog.create(doc);
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "";
}

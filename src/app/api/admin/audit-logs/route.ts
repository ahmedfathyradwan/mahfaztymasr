import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { AuditLog } from "@/models";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(request: Request) {
  try {
    await requireSuperAdmin();
    await connectDB();

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Number(searchParams.get("limit") ?? 50), 200);
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean();

    return NextResponse.json({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}

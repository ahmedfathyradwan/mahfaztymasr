import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      {
        error: first?.message ?? "بيانات غير صالحة",
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  const err = error as { code?: number; message?: string; keyPattern?: Record<string, unknown> };
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0];
    if (field === "username") {
      return NextResponse.json(
        { error: "اسم المستخدم مستخدم بالفعل" },
        { status: 409 }
      );
    }
    if (field === "idempotencyKey") {
      return NextResponse.json(
        { error: "تم تسجيل هذه العملية مسبقاً (مفتاح منع التكرار)" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "سجل مكرر بالفعل" }, { status: 409 });
  }

  console.error("[API ERROR]", error);
  return NextResponse.json(
    { error: err?.message || "حدث خطأ غير متوقع في الخادم" },
    { status: 500 }
  );
}

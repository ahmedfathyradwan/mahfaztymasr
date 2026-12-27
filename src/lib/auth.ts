import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
  type UserRole,
} from "@/lib/constants";
import { connectDB } from "@/lib/db";
import { Shop, User } from "@/models";

export interface SessionPayload {
  userId: string;
  username: string;
  name: string;
  role: UserRole;
  shopId: string | null;
  shopName?: string | null;
}

const BCRYPT_ROUNDS = 10;

function getJwtSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be configured with at least 16 characters");
    }
    return new TextEncoder().encode("dev-only-mahfaztymasr-secret-key-change-in-prod");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });
    if (!payload.userId || !payload.role || !payload.username) {
      return null;
    }
    return {
      userId: String(payload.userId),
      username: String(payload.username),
      name: String(payload.name ?? ""),
      role: payload.role as UserRole,
      shopId: payload.shopId ? String(payload.shopId) : null,
      shopName: payload.shopName ? String(payload.shopName) : null,
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Reads and verifies the current session from cookies, then confirms the user
 * (and shop, if applicable) is still active in MongoDB.
 */
export async function getSession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload) return null;

    await connectDB();
    const user = await User.findById(payload.userId)
      .select("name username role shopId isActive")
      .lean();

    if (!user || !user.isActive) return null;

    let shopName: string | null = null;
    if (user.role !== "super_admin") {
      if (!user.shopId) return null;
      const shop = await Shop.findById(user.shopId).select("name status").lean();
      if (!shop || shop.status !== "active") return null;
      shopName = shop.name;
    }

    return {
      userId: String(user._id),
      username: user.username,
      name: user.name,
      role: user.role,
      shopId: user.shopId ? String(user.shopId) : null,
      shopName,
    };
  } catch {
    return null;
  }
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireAuth(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new AuthError("غير مصرح لك بالوصول، يرجى تسجيل الدخول", 401);
  }
  return session;
}

export async function requireSuperAdmin(): Promise<SessionPayload> {
  const session = await requireAuth();
  if (session.role !== "super_admin") {
    throw new AuthError("هذه الصفحة مخصصة لمدير النظام فقط", 403);
  }
  return session;
}

export async function requireShopSession(): Promise<SessionPayload & { shopId: string }> {
  const session = await requireAuth();
  if (session.role === "super_admin" || !session.shopId) {
    throw new AuthError("يرجى تسجيل الدخول بحساب محل للوصول إلى هذه البيانات", 403);
  }
  return session as SessionPayload & { shopId: string };
}

export async function verifyShopPassword(
  shopId: string,
  password?: string
): Promise<void> {
  if (!password || !password.trim()) {
    throw new AuthError("يرجى إدخال كلمة مرور المحل لتأكيد تعديل الرصيد", 400);
  }

  await connectDB();
  const owner = await User.findOne({ shopId, role: "shop_owner" })
    .select("passwordHash")
    .lean();

  if (!owner) {
    throw new AuthError("حساب صاحب المحل غير موجود", 404);
  }

  const valid = await verifyPassword(password, owner.passwordHash);
  if (!valid) {
    throw new AuthError("كلمة مرور المحل غير صحيحة", 403);
  }
}

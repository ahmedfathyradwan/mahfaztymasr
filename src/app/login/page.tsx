"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/theme-toggle";
import { PwaInstallButton } from "@/components/pwa-register";
import { APP_NAME, APP_NAME_AR } from "@/lib/constants";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "فشل تسجيل الدخول");
        return;
      }
      toast.success(`مرحباً ${data.user.name}`);
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-main)] px-4 py-10 relative">
      <div className="absolute top-4 left-4 flex items-center gap-2">
        <PwaInstallButton />
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <Wallet className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
            {APP_NAME_AR}
          </h1>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {APP_NAME} — نظام إدارة المحافظ الإلكترونية والكاش والأرباح
          </p>
        </div>

        <Card className="p-6 sm:p-8 shadow-lg">
          <div className="mb-6">
            <h2 className="text-lg font-bold">تسجيل الدخول</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              أدخل بيانات الحساب المُسلّمة من إدارة المنصة
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <div>
              <Label htmlFor="username">اسم المستخدم</Label>
              <Input
                id="username"
                type="text"
                autoComplete="username"
                placeholder="مثال: ahmed"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                dir="ltr"
                required
              />
            </div>

            <div>
              <Label htmlFor="password">كلمة المرور</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  dir="ltr"
                  className="pl-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute inset-y-0 left-0 flex items-center px-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>{loading ? "جاري التحقق..." : "دخول إلى لوحة التحكم"}</span>
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-[var(--bg-muted)] p-3 text-[11px] text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>لا يوجد تسجيل عام؛ يتم إنشاء حسابات المحلات عبر مدير النظام فقط.</span>
          </div>
        </Card>

        {/* Wallet provider identity strip */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold">
          <span className="rounded-full px-2.5 py-1 text-white" style={{ background: "#E60000" }}>
            فودافون كاش
          </span>
          <span className="rounded-full px-2.5 py-1 text-white" style={{ background: "#FF7900" }}>
            أورنج كاش
          </span>
          <span className="rounded-full px-2.5 py-1 text-white" style={{ background: "#00A650" }}>
            اتصالات كاش
          </span>
          <span className="rounded-full px-2.5 py-1 text-white" style={{ background: "#7C3AED" }}>
            وي باي
          </span>
          <span
            className="rounded-full px-2.5 py-1 text-white"
            style={{ background: "linear-gradient(135deg, #6C2BD9 0%, #FF7900 100%)" }}
          >
            إنستاباي
          </span>
        </div>
      </div>
    </div>
  );
}

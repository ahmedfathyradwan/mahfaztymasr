"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Banknote,
  BarChart3,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldCheck,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";
import { PwaInstallButton } from "@/components/pwa-register";
import { cn } from "@/lib/utils";
import type { SessionPayload } from "@/lib/auth";
import { APP_NAME, APP_NAME_AR } from "@/lib/constants";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SHOP_NAV: NavItem[] = [
  { href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/wallets", label: "المحافظ الإلكترونية", icon: Wallet },
  { href: "/cash", label: "إدارة الكاش", icon: Banknote },
  { href: "/limits", label: "حدود المحافظ", icon: Gauge },
  { href: "/transactions", label: "العمليات اليومية", icon: ArrowLeftRight },
  { href: "/expenses", label: "المصروفات والأرباح", icon: Receipt },
  { href: "/reports", label: "التقارير المالية", icon: BarChart3 },
  { href: "/settings", label: "الإعدادات", icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "إدارة المنصة", icon: ShieldCheck },
  { href: "/admin/shops", label: "المحلات والاشتراكات", icon: Store },
];

export function AppShell({
  session,
  children,
}: {
  session: SessionPayload;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const navItems = session.role === "super_admin" ? ADMIN_NAV : SHOP_NAV;

  async function handleLogout() {
    try {
      setLoggingOut(true);
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("تم تسجيل الخروج بنجاح");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("حدث خطأ أثناء تسجيل الخروج");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[var(--bg-main)] text-[var(--text-primary)]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar (RTL: right side) */}
      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-64 flex-col border-l border-[var(--border-color)] bg-[var(--bg-sidebar)] transition-transform duration-200 lg:static lg:translate-x-0 no-print",
          mobileOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-color)] px-5">
          <Link
            href={session.role === "super_admin" ? "/admin" : "/dashboard"}
            className="flex items-center gap-2.5"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold leading-tight">{APP_NAME_AR}</p>
              <p className="text-[11px] font-medium text-[var(--text-secondary)] leading-tight">
                {APP_NAME}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] lg:hidden"
            aria-label="إغلاق القائمة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/admin" &&
                item.href !== "/dashboard" &&
                pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-color)] p-3">
          <div className="mb-2 rounded-xl bg-[var(--bg-muted)] p-3">
            <p className="text-xs font-bold truncate">{session.name}</p>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">
              {session.role === "super_admin"
                ? "مدير النظام"
                : session.shopName || "صاحب المحل"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-semibold text-red-500 transition-colors hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            <span>{loggingOut ? "جاري الخروج..." : "تسجيل الخروج"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-sidebar)]/90 px-4 lg:px-6 backdrop-blur-sm no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-muted)] lg:hidden"
              aria-label="فتح القائمة"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-sm font-bold text-[var(--text-primary)]">
                {session.role === "super_admin"
                  ? "لوحة إدارة المنصة"
                  : session.shopName || APP_NAME_AR}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {new Intl.DateTimeFormat("ar-EG", {
                  timeZone: "Africa/Cairo",
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                }).format(new Date())}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <PwaInstallButton />
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}

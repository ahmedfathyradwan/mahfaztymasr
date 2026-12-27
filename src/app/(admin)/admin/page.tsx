"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Loader2,
  PauseCircle,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { formatEGP, formatNumber } from "@/lib/money";
import { formatArabicDateTime } from "@/lib/utils";

interface AdminStats {
  totalShops: number;
  activeShops: number;
  suspendedShops: number;
  totalUsers: number;
  totalWallets: number;
  expiringSoonSubs: number;
  monthlyTransactions: number;
  monthlyVolumePiastres: number;
}

interface LogEntry {
  _id: string;
  userName: string;
  action: string;
  entityType: string;
  createdAt: string;
}

export default function AdminOverviewPage() {
  const [stats, setStats] = React.useState<AdminStats | null>(null);
  const [logs, setLogs] = React.useState<LogEntry[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/stats");
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "تعذر تحميل إحصائيات المنصة");
          return;
        }
        setStats(data.stats);
        setLogs(data.recentLogs || []);
      } catch {
        toast.error("حدث خطأ في الاتصال");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
      </div>
    );
  }

  const cards = [
    {
      label: "إجمالي المحلات",
      value: formatNumber(stats?.totalShops ?? 0),
      icon: Store,
      color: "text-blue-500 bg-blue-500/10",
    },
    {
      label: "المحلات النشطة",
      value: formatNumber(stats?.activeShops ?? 0),
      icon: CheckCircle2,
      color: "text-emerald-500 bg-emerald-500/10",
    },
    {
      label: "المحلات الموقوفة",
      value: formatNumber(stats?.suspendedShops ?? 0),
      icon: PauseCircle,
      color: "text-red-500 bg-red-500/10",
    },
    {
      label: "المستخدمين المسجلين",
      value: formatNumber(stats?.totalUsers ?? 0),
      icon: Users,
      color: "text-violet-500 bg-violet-500/10",
    },
    {
      label: "إجمالي المحافظ",
      value: formatNumber(stats?.totalWallets ?? 0),
      icon: Wallet,
      color: "text-orange-500 bg-orange-500/10",
    },
    {
      label: "حجم معاملات الشهر",
      value: formatEGP(stats?.monthlyVolumePiastres ?? 0),
      icon: TrendingUp,
      color: "text-cyan-500 bg-cyan-500/10",
    },
    {
      label: "عدد معاملات الشهر",
      value: formatNumber(stats?.monthlyTransactions ?? 0),
      icon: Activity,
      color: "text-indigo-500 bg-indigo-500/10",
    },
    {
      label: "اشتراكات تنتهي خلال 7 أيام",
      value: formatNumber(stats?.expiringSoonSubs ?? 0),
      icon: CalendarClock,
      color: "text-amber-500 bg-amber-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">لوحة إدارة المنصة</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            مراقبة المحلات والاشتراكات وإحصائيات منصة محفظتي مصر
          </p>
        </div>
        <Link href="/admin/shops">
          <Button>
            <Store className="h-4 w-4" />
            إدارة المحلات وإنشاء حساب
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    {c.label}
                  </p>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums">
                    {c.value}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 ${c.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">أحدث سجل النشاطات</h2>
          <Badge variant="muted">{logs.length} سجل</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                <th className="py-2.5 px-3 text-right font-semibold">المستخدم</th>
                <th className="py-2.5 px-3 text-right font-semibold">الإجراء</th>
                <th className="py-2.5 px-3 text-right font-semibold">الكيان</th>
                <th className="py-2.5 px-3 text-right font-semibold">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-xs text-[var(--text-secondary)]"
                  >
                    لا توجد نشاطات مسجلة بعد
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log._id}
                    className="border-b border-[var(--border-color)] last:border-0"
                  >
                    <td className="py-2.5 px-3 font-semibold">{log.userName}</td>
                    <td className="py-2.5 px-3">
                      <Badge variant="default">{log.action}</Badge>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[var(--text-secondary)]">
                      {log.entityType}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatArabicDateTime(log.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

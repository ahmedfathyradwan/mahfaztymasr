"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  Coins,
  Layers,
  Loader2,
  Plus,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { WalletIcon } from "@/components/wallet-badge";
import { TransactionModal, type SendReceiveMode } from "@/components/transaction-modal";
import { formatEGP, formatNumber } from "@/lib/money";
import { formatArabicDateTime } from "@/lib/utils";
import { TRANSACTION_TYPE_LABELS, type TransactionType } from "@/lib/constants";

interface DashboardWallet {
  _id: string;
  providerCode: string;
  providerNameAr: string;
  displayName: string;
  phoneNumber: string;
  currentBalancePiastres: number;
  monthlyLimitPiastres: number;
  usedPiastres: number;
  remainingPiastres: number;
  usagePercent: number;
  isLowBalance: boolean;
  isNearLimit: boolean;
  color: string;
  secondaryColor?: string;
  status: string;
}

interface DashboardData {
  shop: { name: string; currentCashPiastres: number };
  summary: {
    totalWalletBalancePiastres: number;
    totalCashPiastres: number;
    totalLiquidityPiastres: number;
    todayTransactionCount: number;
    todayVolumePiastres: number;
    todayCommissionPiastres: number;
    todayExpensePiastres: number;
    todayNetProfitPiastres: number;
  };
  wallets: DashboardWallet[];
  recentTransactions: Array<{
    _id: string;
    type: TransactionType;
    amountPiastres: number;
    commissionPiastres: number;
    commissionSource: "auto" | "manual";
    status: string;
    transactionDate: string;
    customerPhone: string;
    walletId?: { displayName: string; providerNameAr: string; providerCode: string; color: string };
  }>;
  charts: {
    daily: Array<{ label: string; netProfit: number; commission: number; volume: number }>;
    weekly: Array<{ label: string; netProfit: number; commission: number; volume: number }>;
    monthly: Array<{ label: string; netProfit: number; commission: number; volume: number }>;
  };
  alerts: Array<{
    walletId: string;
    walletName: string;
    providerNameAr: string;
    color: string;
    type: string;
    message: string;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [userName, setUserName] = React.useState("صاحب المحل");
  const [loading, setLoading] = React.useState(true);
  const [chartTab, setChartTab] = React.useState<"daily" | "weekly" | "monthly">("daily");
  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [txDefaultType, setTxDefaultType] = React.useState<SendReceiveMode>("send");

  const loadDashboard = React.useCallback(async () => {
    try {
      const [dashRes, meRes] = await Promise.all([
        fetch("/api/dashboard"),
        fetch("/api/auth/me"),
      ]);
      const dashJson = await dashRes.json();
      if (!dashRes.ok) {
        toast.error(dashJson.error || "تعذر تحميل بيانات لوحة التحكم");
        return;
      }
      setData(dashJson);
      if (meRes.ok) {
        const meJson = await meRes.json();
        if (meJson.user?.name) setUserName(meJson.user.name);
      }
    } catch {
      toast.error("حدث خطأ في الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function openQuickTx(t: SendReceiveMode) {
    setTxDefaultType(t);
    setTxModalOpen(true);
  }

  if (loading) {
    return (
      <div className="flex h-72 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  const s = data?.summary;
  const chartData =
    chartTab === "daily"
      ? data?.charts.daily ?? []
      : chartTab === "weekly"
      ? data?.charts.weekly ?? []
      : data?.charts.monthly ?? [];

  const summaryCards = [
    {
      label: "إجمالي أرصدة المحافظ",
      value: formatEGP(s?.totalWalletBalancePiastres ?? 0),
      icon: Wallet,
      color: "text-blue-500 bg-blue-500/10",
    },
    {
      label: "إجمالي الكاش في المحل",
      value: formatEGP(s?.totalCashPiastres ?? 0),
      icon: Banknote,
      color: "text-emerald-500 bg-emerald-500/10",
    },
    {
      label: "إجمالي السيولة المتاحة",
      value: formatEGP(s?.totalLiquidityPiastres ?? 0),
      icon: Layers,
      color: "text-violet-500 bg-violet-500/10",
    },
    {
      label: "عدد عمليات اليوم",
      value: formatNumber(s?.todayTransactionCount ?? 0),
      icon: Activity,
      color: "text-cyan-500 bg-cyan-500/10",
    },
    {
      label: "حجم معاملات اليوم",
      value: formatEGP(s?.todayVolumePiastres ?? 0),
      icon: ArrowUpRight,
      color: "text-amber-500 bg-amber-500/10",
    },
    {
      label: "عمولات اليوم",
      value: formatEGP(s?.todayCommissionPiastres ?? 0),
      icon: Coins,
      color: "text-indigo-500 bg-indigo-500/10",
    },
    {
      label: "صافي ربح اليوم",
      value: formatEGP(s?.todayNetProfitPiastres ?? 0),
      icon: TrendingUp,
      color:
        (s?.todayNetProfitPiastres ?? 0) >= 0
          ? "text-emerald-500 bg-emerald-500/10"
          : "text-red-500 bg-red-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            مرحباً {userName}، إليك ملخص حسابات محلك اليوم.
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {data?.shop.name} — متابعة حية للمحافظ الإلكترونية والكاش والأرباح
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full md:w-auto">
          <Button
            size="lg"
            onClick={() => openQuickTx("send")}
            className="bg-orange-500 hover:bg-orange-600 text-white w-full sm:w-auto sm:min-w-[140px]"
          >
            <ArrowUpRight className="h-5 w-5" />
            إرسال
          </Button>
          <Button
            size="lg"
            onClick={() => openQuickTx("receive")}
            className="bg-emerald-600 hover:bg-emerald-700 text-white w-full sm:w-auto sm:min-w-[140px]"
          >
            <ArrowDownLeft className="h-5 w-5" />
            إستلام
          </Button>
        </div>
      </div>

      {/* Low Balance / Monthly Limit Alerts */}
      {data?.alerts && data.alerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.alerts.map((a, idx) => (
            <div
              key={`${a.walletId}-${idx}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                <div>
                  <p className="font-bold text-[var(--text-primary)]">{a.walletName}</p>
                  <p className="text-[var(--text-secondary)]">{a.message}</p>
                </div>
              </div>
              <Link href="/wallets">
                <Badge variant="warning">مراجعة</Badge>
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                    {c.label}
                  </p>
                  <p className="mt-2 text-xl font-extrabold tabular-nums truncate">
                    {c.value}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 shrink-0 ${c.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Individual Wallets Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">أرصدة المحافظ والحد الشهري</h2>
          <Link
            href="/wallets"
            className="text-xs font-semibold text-blue-500 hover:underline inline-flex items-center gap-1"
          >
            إدارة المحافظ
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!data?.wallets.length ? (
          <Card className="p-8 text-center">
            <Wallet className="h-10 w-10 mx-auto mb-2 text-[var(--text-secondary)] opacity-50" />
            <p className="text-sm font-bold">لم تقم بإضافة أي محفظة بعد</p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              أضف محافظ فودافون كاش أو أورنج أو اتصالات أو إنستاباي للبدء في تسجيل العمليات
            </p>
            <Link href="/wallets" className="mt-4 inline-block">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                إضافة محفظة
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {data.wallets.map((w) => {
              const isInstaPay = w.providerCode.toLowerCase().includes("instapay");
              const barColor =
                w.usagePercent >= 90
                  ? "#EF4444"
                  : w.usagePercent >= 75
                  ? "#F59E0B"
                  : w.color;

              return (
                <Card key={w._id} className="overflow-hidden">
                  <div
                    className="h-1.5 w-full"
                    style={{
                      background: isInstaPay
                        ? `linear-gradient(90deg, ${w.color} 0%, ${w.secondaryColor || "#FF7900"} 100%)`
                        : w.color,
                    }}
                  />
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <WalletIcon
                          providerCode={w.providerCode}
                          color={w.color}
                          secondaryColor={w.secondaryColor}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{w.displayName}</p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {w.providerNameAr}
                          </p>
                        </div>
                      </div>
                      {w.isLowBalance && <Badge variant="danger">منخفض</Badge>}
                    </div>

                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">الرصيد الحالي</p>
                      <p className="text-xl font-extrabold tabular-nums">
                        {formatEGP(w.currentBalancePiastres)}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)]">
                          استهلاك الحد الشهري
                        </span>
                        <span className="font-bold tabular-nums">{w.usagePercent}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${w.usagePercent}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                        المتبقي: {formatEGP(w.remainingPiastres, { decimals: false })}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Profit Chart & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">مؤشر الأرباح والعمولات</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                صافي الربح مقارنة بالعمولات المحصّلة (بالجنيه المصري)
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-0.5 text-xs">
              {(
                [
                  { id: "daily", label: "يومي" },
                  { id: "weekly", label: "أسبوعي" },
                  { id: "monthly", label: "شهري" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChartTab(t.id)}
                  className={`rounded-md px-3 py-1 font-semibold transition-colors cursor-pointer ${
                    chartTab === t.id
                      ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-color)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="commission" name="العمولات" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="netProfit" name="صافي الربح" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">أحدث العمليات</h2>
            <Link
              href="/transactions"
              className="text-xs font-semibold text-blue-500 hover:underline inline-flex items-center gap-1"
            >
              عرض الكل
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex-1 space-y-2.5">
            {!data?.recentTransactions.length ? (
              <div className="py-12 text-center text-xs text-[var(--text-secondary)]">
                لا توجد عمليات مسجلة بعد
              </div>
            ) : (
              data.recentTransactions.map((tx) => (
                <div
                  key={tx._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <WalletIcon
                      providerCode={tx.walletId?.providerCode || "custom"}
                      color={tx.walletId?.color || "#3B82F6"}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {TRANSACTION_TYPE_LABELS[tx.type]}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {tx.walletId?.displayName || "-"} • {formatArabicDateTime(tx.transactionDate)}
                      </p>
                    </div>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <p className="text-xs font-extrabold">{formatEGP(tx.amountPiastres)}</p>
                    <p className="text-[11px] font-semibold text-emerald-500">
                      +{formatEGP(tx.commissionPiastres, { decimals: false })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        wallets={data?.wallets || []}
        defaultType={txDefaultType}
        onSuccess={loadDashboard}
      />
    </div>
  );
}

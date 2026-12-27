"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import { Download, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { formatEGP, formatNumber } from "@/lib/money";
import { TRANSACTION_TYPE_LABELS, type TransactionType } from "@/lib/constants";
import { getDateKey } from "@/lib/utils";

interface ReportData {
  range: { from: string; to: string };
  totals: {
    transactionCount: number;
    totalVolumePiastres: number;
    totalCommissionPiastres: number;
    totalCostPiastres: number;
    totalExpensePiastres: number;
    netProfitPiastres: number;
  };
  walletBreakdown: Array<{
    walletId: string;
    displayName: string;
    providerNameAr: string;
    color: string;
    currentBalancePiastres: number;
    count: number;
    volumePiastres: number;
    commissionPiastres: number;
  }>;
  dailySummaries: Array<{
    _id: string;
    dateKey: string;
    transactionCount: number;
    volumePiastres: number;
    commissionPiastres: number;
    expensePiastres: number;
    netProfitPiastres: number;
  }>;
  transactions: Array<{
    _id: string;
    dateKey: string;
    type: TransactionType;
    amountPiastres: number;
    commissionPiastres: number;
    netProfitPiastres: number;
    customerPhone: string;
    walletId?: { displayName: string; providerNameAr: string };
  }>;
}

export default function ReportsPage() {
  const [from, setFrom] = React.useState(() =>
    getDateKey(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000))
  );
  const [to, setTo] = React.useState(() => getDateKey());
  const [data, setData] = React.useState<ReportData | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadReport = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/reports?from=${from}&to=${to}`);
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "تعذر تحميل التقرير");
        return;
      }
      setData(json);
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  React.useEffect(() => {
    loadReport();
  }, [loadReport]);

  function exportExcel() {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    const txRows = data.transactions.map((tx) => ({
      التاريخ: tx.dateKey,
      المحفظة: tx.walletId?.displayName || "-",
      النوع: TRANSACTION_TYPE_LABELS[tx.type] || tx.type,
      "المبلغ (ج.م)": tx.amountPiastres / 100,
      "العمولة (ج.م)": tx.commissionPiastres / 100,
      "صافي الربح (ج.م)": tx.netProfitPiastres / 100,
      "رقم العميل": tx.customerPhone || "",
    }));
    const txSheet = XLSX.utils.json_to_sheet(txRows);
    XLSX.utils.book_append_sheet(wb, txSheet, "العمليات");

    const dailyRows = data.dailySummaries.map((d) => ({
      التاريخ: d.dateKey,
      "عدد العمليات": d.transactionCount,
      "الحجم (ج.م)": d.volumePiastres / 100,
      "العمولات (ج.م)": d.commissionPiastres / 100,
      "المصروفات (ج.م)": d.expensePiastres / 100,
      "صافي الربح (ج.م)": d.netProfitPiastres / 100,
    }));
    const dailySheet = XLSX.utils.json_to_sheet(dailyRows);
    XLSX.utils.book_append_sheet(wb, dailySheet, "الملخص اليومي");

    XLSX.writeFile(wb, `mahfaztymasr-report-${from}-to-${to}.xlsx`);
    toast.success("تم تصدير التقرير بصيغة Excel");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-extrabold">التقارير المالية</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            تقارير يومية وشهرية وتقارير المحافظ والأرباح قابلة للتصدير
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={exportExcel} disabled={!data}>
            <Download className="h-4 w-4" />
            تصدير Excel
          </Button>
          <Button onClick={() => window.print()} disabled={!data}>
            <Printer className="h-4 w-4" />
            طباعة / PDF
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-wrap items-end gap-4 no-print">
        <div>
          <Label>من تاريخ</Label>
          <Input
            type="date"
            dir="ltr"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div>
          <Label>إلى تاريخ</Label>
          <Input
            type="date"
            dir="ltr"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <Button variant="secondary" onClick={loadReport}>
          تحديث التقرير
        </Button>
      </Card>

      {loading ? (
        <div className="flex h-60 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
        </div>
      ) : (
        <>
          {/* Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card className="p-4">
              <p className="text-xs text-[var(--text-secondary)]">عدد العمليات</p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums">
                {formatNumber(data?.totals.transactionCount ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--text-secondary)]">حجم التداول</p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums">
                {formatEGP(data?.totals.totalVolumePiastres ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--text-secondary)]">إجمالي العمولات</p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums text-blue-500">
                {formatEGP(data?.totals.totalCommissionPiastres ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[var(--text-secondary)]">إجمالي المصروفات</p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums text-red-500">
                {formatEGP(data?.totals.totalExpensePiastres ?? 0)}
              </p>
            </Card>
            <Card className="p-4 border-emerald-500/30 bg-emerald-500/5">
              <p className="text-xs text-[var(--text-secondary)]">صافي الربح</p>
              <p className="mt-1.5 text-xl font-extrabold tabular-nums text-emerald-500">
                {formatEGP(data?.totals.netProfitPiastres ?? 0)}
              </p>
            </Card>
          </div>

          {/* Wallet Breakdown */}
          <Card className="overflow-hidden">
            <div className="border-b border-[var(--border-color)] px-5 py-4">
              <h2 className="text-base font-bold">ملخص أداء المحافظ</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                    <th className="py-3 px-4 text-right">المحفظة</th>
                    <th className="py-3 px-4 text-right">عدد العمليات</th>
                    <th className="py-3 px-4 text-right">حجم المعاملات</th>
                    <th className="py-3 px-4 text-right">العمولات</th>
                    <th className="py-3 px-4 text-right">الرصيد الحالي</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.walletBreakdown ?? []).map((w) => (
                    <tr
                      key={w.walletId}
                      className="border-b border-[var(--border-color)] last:border-0 text-xs"
                    >
                      <td className="py-3 px-4 font-bold">{w.displayName}</td>
                      <td className="py-3 px-4 tabular-nums">{w.count}</td>
                      <td className="py-3 px-4 tabular-nums">{formatEGP(w.volumePiastres)}</td>
                      <td className="py-3 px-4 tabular-nums font-bold text-emerald-500">
                        {formatEGP(w.commissionPiastres)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-bold">
                        {formatEGP(w.currentBalancePiastres)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Daily Summaries */}
          <Card className="overflow-hidden">
            <div className="border-b border-[var(--border-color)] px-5 py-4">
              <h2 className="text-base font-bold">الملخص اليومي للفترة</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                    <th className="py-3 px-4 text-right">التاريخ</th>
                    <th className="py-3 px-4 text-right">العمليات</th>
                    <th className="py-3 px-4 text-right">الحجم</th>
                    <th className="py-3 px-4 text-right">العمولات</th>
                    <th className="py-3 px-4 text-right">المصروفات</th>
                    <th className="py-3 px-4 text-right">صافي الربح</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.dailySummaries ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-xs text-[var(--text-secondary)]"
                      >
                        لا توجد بيانات في هذه الفترة
                      </td>
                    </tr>
                  ) : (
                    data?.dailySummaries.map((d) => (
                      <tr
                        key={d._id}
                        className="border-b border-[var(--border-color)] last:border-0 text-xs tabular-nums"
                      >
                        <td className="py-3 px-4 font-semibold" dir="ltr">
                          {d.dateKey}
                        </td>
                        <td className="py-3 px-4">{d.transactionCount}</td>
                        <td className="py-3 px-4">{formatEGP(d.volumePiastres)}</td>
                        <td className="py-3 px-4 text-blue-500">
                          {formatEGP(d.commissionPiastres)}
                        </td>
                        <td className="py-3 px-4 text-red-500">
                          {formatEGP(d.expensePiastres)}
                        </td>
                        <td className="py-3 px-4 font-extrabold text-emerald-500">
                          {formatEGP(d.netProfitPiastres)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

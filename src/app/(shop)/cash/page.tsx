"use client";

import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  Gauge,
  Loader2,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { WalletIcon } from "@/components/wallet-badge";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  Textarea,
} from "@/components/ui/primitives";
import { formatEGP } from "@/lib/money";
import { formatArabicDateTime, getDateKey } from "@/lib/utils";

const ENTRY_TYPE_LABELS: Record<string, string> = {
  opening: "رصيد افتتاحي",
  transaction_in: "دخول من عملية",
  transaction_out: "صرف لعملية",
  adjustment_in: "إيداع/تعديل بالزيادة",
  adjustment_out: "سحب/تعديل بالنقص",
  expense: "مصروف",
  reversal: "عكس عملية",
};

interface CashEntry {
  _id: string;
  entryType: string;
  amountPiastres: number;
  balanceAfterPiastres: number;
  notes: string;
  entryDate: string;
  createdByName: string;
}

interface ClosingItem {
  _id: string;
  dateKey: string;
  closingExpectedCashPiastres: number;
  closingActualCashPiastres: number;
  cashDifferencePiastres: number;
  closedByName: string;
  closingNotes: string;
}

export default function CashPage() {
  const [loading, setLoading] = React.useState(true);
  const [dateKey, setDateKey] = React.useState(() => getDateKey());
  const [summary, setSummary] = React.useState({
    openingCashTodayPiastres: 0,
    cashInTodayPiastres: 0,
    cashOutTodayPiastres: 0,
    expectedCashPiastres: 0,
    todayClosing: null as null | {
      isClosed: boolean;
      closingActualCashPiastres: number | null;
      cashDifferencePiastres: number | null;
    },
  });
  const [entries, setEntries] = React.useState<CashEntry[]>([]);
  const [closings, setClosings] = React.useState<ClosingItem[]>([]);

  const [adjustOpen, setAdjustOpen] = React.useState(false);
  const [closeOpen, setCloseOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [cashBalanceInput, setCashBalanceInput] = React.useState("");
  const [cashPassword, setCashPassword] = React.useState("");

  const [closeForm, setCloseForm] = React.useState({
    actualCashEgp: "",
    notes: "",
  });

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/cash?dateKey=${dateKey}`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تحميل بيانات الكاش");
        return;
      }
      setSummary(data.summary);
      setEntries(data.entries || []);
      setClosings(data.recentClosings || []);
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setLoading(false);
    }
  }, [dateKey]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(cashBalanceInput);
    if (!Number.isFinite(numeric) || numeric < 0 || cashBalanceInput === "") {
      toast.error("يرجى إدخال رصيد صحيح");
      return;
    }
    if (!cashPassword.trim()) {
      toast.error("يرجى إدخال كلمة مرور المحل");
      return;
    }
    try {
      setSaving(true);
      const res = await fetch("/api/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setBalanceEgp: numeric,
          shopPassword: cashPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تعديل الرصيد");
        return;
      }
      toast.success("تم تحديث رصيد الكاش بنجاح");
      setAdjustOpen(false);
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  async function handleCloseDay(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/cash/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateKey,
          actualCashEgp: Number(closeForm.actualCashEgp),
          notes: closeForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر إقفال اليومية");
        return;
      }
      toast.success("تم إقفال الخزينة اليومية بنجاح");
      setCloseOpen(false);
      setCloseForm({ actualCashEgp: "", notes: "" });
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  const diffPiastres =
    closeForm.actualCashEgp !== ""
      ? Math.round(Number(closeForm.actualCashEgp) * 100) - summary.expectedCashPiastres
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">إدارة الكاش والخزينة</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            سجل حركات النقدية في المحل والتسوية اليومية وإقفال الدرج
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            dir="ltr"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="w-40"
          />
          <Button
            variant="outline"
            onClick={() => {
              setCashBalanceInput(String(summary.expectedCashPiastres / 100));
              setCashPassword("");
              setAdjustOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            تعديل رصيد الكاش
          </Button>
          <Button
            onClick={() => {
              setCloseForm({
                actualCashEgp: String(summary.expectedCashPiastres / 100),
                notes: "",
              });
              setCloseOpen(true);
            }}
          >
            <ClipboardCheck className="h-4 w-4" />
            إقفال اليومية
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            الرصيد الافتتاحي اليوم
          </p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">
            {formatEGP(summary.openingCashTodayPiastres)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-500" />
            الكاش الداخل اليوم
          </p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-emerald-500">
            +{formatEGP(summary.cashInTodayPiastres)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            <ArrowUpRight className="h-3.5 w-3.5 text-red-500" />
            الكاش الخارج اليوم
          </p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-red-500">
            -{formatEGP(summary.cashOutTodayPiastres)}
          </p>
        </Card>
        <Card className="p-5 border-blue-500/40 bg-blue-500/5">
          <p className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            <Banknote className="h-3.5 w-3.5 text-blue-500" />
            الرصيد المتوقع حالياً
          </p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-blue-600 dark:text-blue-400">
            {formatEGP(summary.expectedCashPiastres)}
          </p>
        </Card>
      </div>

      {/* Ledger Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--border-color)] px-5 py-4 flex items-center justify-between">
          <h2 className="text-base font-bold">سجل حركات الكاش (Ledger)</h2>
          <Badge variant="muted">{entries.length} حركة</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                <th className="py-3 px-4 text-right font-semibold">النوع</th>
                <th className="py-3 px-4 text-right font-semibold">المبلغ</th>
                <th className="py-3 px-4 text-right font-semibold">الرصيد بعد الحركة</th>
                <th className="py-3 px-4 text-right font-semibold">الملاحظات</th>
                <th className="py-3 px-4 text-right font-semibold">المسؤول</th>
                <th className="py-3 px-4 text-right font-semibold">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-500" />
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-xs text-[var(--text-secondary)]"
                  >
                    لا توجد حركات نقدية مسجلة بعد
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr
                    key={entry._id}
                    className="border-b border-[var(--border-color)] last:border-0"
                  >
                    <td className="py-3 px-4">
                      <Badge variant={entry.amountPiastres >= 0 ? "success" : "danger"}>
                        {ENTRY_TYPE_LABELS[entry.entryType] || entry.entryType}
                      </Badge>
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-extrabold tabular-nums ${
                        entry.amountPiastres >= 0 ? "text-emerald-500" : "text-red-500"
                      }`}
                    >
                      {entry.amountPiastres >= 0 ? "+" : ""}
                      {formatEGP(entry.amountPiastres)}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold tabular-nums">
                      {formatEGP(entry.balanceAfterPiastres)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                      {entry.notes}
                    </td>
                    <td className="py-3 px-4 text-xs">{entry.createdByName}</td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatArabicDateTime(entry.entryDate)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Recent Closings */}
      {closings.length > 0 && (
        <Card className="p-5">
          <h2 className="text-base font-bold mb-4 flex items-center gap-2">
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
            سجل الإقفالات اليومية الأخيرة
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                  <th className="py-2 px-3 text-right">التاريخ</th>
                  <th className="py-2 px-3 text-right">المتوقع</th>
                  <th className="py-2 px-3 text-right">الفعلي</th>
                  <th className="py-2 px-3 text-right">الفرق</th>
                  <th className="py-2 px-3 text-right">ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {closings.map((c) => (
                  <tr key={c._id} className="border-b border-[var(--border-color)] last:border-0 text-xs">
                    <td className="py-2.5 px-3 font-semibold" dir="ltr">
                      {c.dateKey}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {formatEGP(c.closingExpectedCashPiastres)}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-bold">
                      {formatEGP(c.closingActualCashPiastres)}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      <Badge
                        variant={
                          c.cashDifferencePiastres === 0
                            ? "success"
                            : c.cashDifferencePiastres > 0
                            ? "info"
                            : "danger"
                        }
                      >
                        {formatEGP(c.cashDifferencePiastres)}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-secondary)]">
                      {c.closingNotes || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Wallet Limits Reference Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="overflow-hidden lg:col-span-8">
          <div className="border-b border-[var(--border-color)] px-5 py-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Gauge className="h-4.5 w-4.5 text-blue-500" />
              الحدود اليومية والشهرية للمحافظ الإلكترونية
            </h2>
            <Badge variant="muted">بالجنيه المصري</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                  <th className="py-3 px-4 text-right font-semibold">المحفظة</th>
                  <th className="py-3 px-4 text-right font-semibold">أقصى رصيد</th>
                  <th className="py-3 px-4 text-right font-semibold">يومياً</th>
                  <th className="py-3 px-4 text-right font-semibold">شهرياً</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    code: "vodafone_cash",
                    name: "فودافون كاش",
                    color: "#E60000",
                    maxBalance: "100,000",
                    daily: "60,000",
                    monthly: "200,000",
                  },
                  {
                    code: "orange_cash",
                    name: "أورنج كاش",
                    color: "#FF7900",
                    maxBalance: "200,000",
                    daily: "60,000",
                    monthly: "200,000",
                  },
                  {
                    code: "etisalat_cash",
                    name: "اتصالات كاش",
                    color: "#00A650",
                    maxBalance: "غير مؤكد",
                    daily: "غير مؤكد",
                    monthly: "غير مؤكد",
                  },
                  {
                    code: "we_pay",
                    name: "WE Pay",
                    color: "#7C3AED",
                    maxBalance: "200,000",
                    daily: "60,000",
                    monthly: "200,000",
                  },
                ].map((row) => (
                  <tr
                    key={row.code}
                    className="border-b border-[var(--border-color)] last:border-0 text-xs"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <WalletIcon providerCode={row.code} color={row.color} size="sm" />
                        <span className="font-bold">{row.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-nums">
                      {row.maxBalance}
                    </td>
                    <td className="py-3 px-4 font-semibold tabular-nums">{row.daily}</td>
                    <td className="py-3 px-4 font-bold tabular-nums text-blue-500">
                      {row.monthly}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden lg:col-span-4">
          <div className="border-b border-[var(--border-color)] px-5 py-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <WalletIcon
                providerCode="instapay"
                color="#6C2BD9"
                secondaryColor="#FF7900"
                size="sm"
              />
              <h2 className="text-base font-bold">إنستاباي (InstaPay)</h2>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                  <th className="py-3 px-4 text-right font-semibold">نوع الحد</th>
                  <th className="py-3 px-4 text-right font-semibold">القيمة</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: "أقصى تحويل للعملية الواحدة", value: "70,000 جنيه" },
                  { label: "أقصى تحويل يومي", value: "120,000 جنيه" },
                  { label: "أقصى تحويل شهري", value: "400,000 جنيه" },
                ].map((item) => (
                  <tr
                    key={item.label}
                    className="border-b border-[var(--border-color)] last:border-0 text-xs"
                  >
                    <td className="py-3 px-4 font-semibold">{item.label}</td>
                    <td className="py-3 px-4 font-bold tabular-nums text-violet-500">
                      {item.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Cash Balance Edit Modal (single input only) */}
      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="تعديل رصيد الكاش"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <Label htmlFor="cash-balance-input">الرصيد الحالي (ج.م)</Label>
            <Input
              id="cash-balance-input"
              type="number"
              step="0.01"
              min="0"
              required
              autoFocus
              className="tabular-nums font-bold text-lg h-12"
              value={cashBalanceInput}
              onChange={(e) => setCashBalanceInput(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cash-password-input">كلمة مرور المحل</Label>
            <Input
              id="cash-password-input"
              type="password"
              dir="ltr"
              placeholder="••••••••"
              required
              value={cashPassword}
              onChange={(e) => setCashPassword(e.target.value)}
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdjustOpen(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              حفظ
            </Button>
          </div>
        </form>
      </Modal>

      {/* Daily Closing Modal */}
      <Modal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title={`إقفال الخزينة ليوم ${dateKey}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCloseDay} className="space-y-4">
          <div className="rounded-xl bg-[var(--bg-muted)] p-3 text-xs flex justify-between">
            <span>الرصيد المتوقع حسب السجلات:</span>
            <span className="font-extrabold tabular-nums">
              {formatEGP(summary.expectedCashPiastres)}
            </span>
          </div>
          <div>
            <Label>الرصيد الفعلي في الدرج (ج.م)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              required
              value={closeForm.actualCashEgp}
              onChange={(e) =>
                setCloseForm({ ...closeForm, actualCashEgp: e.target.value })
              }
            />
          </div>
          {diffPiastres !== null && (
            <div className="flex justify-between text-xs px-1">
              <span>الفرق (الفعلي - المتوقع):</span>
              <span
                className={`font-bold tabular-nums ${
                  diffPiastres === 0
                    ? "text-emerald-500"
                    : diffPiastres > 0
                    ? "text-blue-500"
                    : "text-red-500"
                }`}
              >
                {formatEGP(diffPiastres)}
              </span>
            </div>
          )}
          <div>
            <Label>ملاحظات الإقفال (اختياري)</Label>
            <Textarea
              value={closeForm.notes}
              onChange={(e) =>
                setCloseForm({ ...closeForm, notes: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCloseOpen(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              تأكيد الإقفال
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

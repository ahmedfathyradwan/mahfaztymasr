"use client";

import * as React from "react";
import { Loader2, Plus, Receipt, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { EXPENSE_CATEGORY_LABELS, type ExpenseCategory } from "@/lib/constants";
import { formatEGP } from "@/lib/money";
import { formatArabicDate } from "@/lib/utils";

interface ProfitBucket {
  commissionPiastres: number;
  transactionCostPiastres: number;
  expensePiastres: number;
  netProfitPiastres: number;
}

interface ExpenseItem {
  _id: string;
  title: string;
  category: ExpenseCategory;
  amountPiastres: number;
  expenseDate: string;
  notes: string;
  deductedFromCash: boolean;
  createdByName: string;
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = React.useState<ExpenseItem[]>([]);
  const [profit, setProfit] = React.useState<{
    daily: ProfitBucket;
    weekly: ProfitBucket;
    monthly: ProfitBucket;
  }>({
    daily: { commissionPiastres: 0, transactionCostPiastres: 0, expensePiastres: 0, netProfitPiastres: 0 },
    weekly: { commissionPiastres: 0, transactionCostPiastres: 0, expensePiastres: 0, netProfitPiastres: 0 },
    monthly: { commissionPiastres: 0, transactionCostPiastres: 0, expensePiastres: 0, netProfitPiastres: 0 },
  });
  const [loading, setLoading] = React.useState(true);
  const [addOpen, setAddOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    title: "",
    category: "other" as ExpenseCategory,
    amountEgp: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    notes: "",
    deductFromCash: true,
  });

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/expenses");
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تحميل المصروفات");
        return;
      }
      setExpenses(data.expenses || []);
      if (data.profitSummary) setProfit(data.profitSummary);
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          amountEgp: Number(form.amountEgp),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تسجيل المصروف");
        return;
      }
      toast.success("تم تسجيل المصروف وتحديث صافي الربح");
      setAddOpen(false);
      setForm({
        title: "",
        category: "other",
        amountEgp: "",
        expenseDate: new Date().toISOString().slice(0, 10),
        notes: "",
        deductFromCash: true,
      });
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  const buckets = [
    { label: "أرباح اليوم", data: profit.daily },
    { label: "أرباح آخر 7 أيام", data: profit.weekly },
    { label: "أرباح هذا الشهر", data: profit.monthly },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">المصروفات وحساب صافي الربح</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            صافي الربح = إجمالي العمولات − إجمالي المصروفات − تكلفة العمليات
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          إضافة مصروف
        </Button>
      </div>

      {/* Profit Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {buckets.map((b) => (
          <Card key={b.label} className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">{b.label}</p>
              <TrendingUp
                className={`h-5 w-5 ${
                  b.data.netProfitPiastres >= 0 ? "text-emerald-500" : "text-red-500"
                }`}
              />
            </div>
            <p
              className={`text-2xl font-extrabold tabular-nums ${
                b.data.netProfitPiastres >= 0 ? "text-emerald-500" : "text-red-500"
              }`}
            >
              {formatEGP(b.data.netProfitPiastres)}
            </p>
            <div className="space-y-1 text-xs border-t border-[var(--border-color)] pt-2.5 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">العمولات</span>
                <span className="font-semibold text-blue-500">
                  +{formatEGP(b.data.commissionPiastres)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">المصروفات</span>
                <span className="font-semibold text-red-500">
                  -{formatEGP(b.data.expensePiastres)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">تكاليف العمليات</span>
                <span className="font-semibold text-amber-500">
                  -{formatEGP(b.data.transactionCostPiastres)}
                </span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Expenses Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-[var(--border-color)] px-5 py-4 flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Receipt className="h-4.5 w-4.5" />
            سجل المصروفات
          </h2>
          <Badge variant="muted">{expenses.length} مصروف</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                <th className="py-3 px-4 text-right font-semibold">البند</th>
                <th className="py-3 px-4 text-right font-semibold">التصنيف</th>
                <th className="py-3 px-4 text-right font-semibold">المبلغ</th>
                <th className="py-3 px-4 text-right font-semibold">الخصم من الكاش</th>
                <th className="py-3 px-4 text-right font-semibold">التاريخ</th>
                <th className="py-3 px-4 text-right font-semibold">ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-500" />
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-xs text-[var(--text-secondary)]"
                  >
                    لا توجد مصروفات مسجلة بعد
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr
                    key={exp._id}
                    className="border-b border-[var(--border-color)] last:border-0"
                  >
                    <td className="py-3 px-4 font-bold text-xs">{exp.title}</td>
                    <td className="py-3 px-4">
                      <Badge variant="muted">
                        {EXPENSE_CATEGORY_LABELS[exp.category] || exp.category}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-xs font-extrabold text-red-500 tabular-nums">
                      -{formatEGP(exp.amountPiastres)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {exp.deductedFromCash ? "نعم" : "لا"}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                      {formatArabicDate(exp.expenseDate)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                      {exp.notes || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="تسجيل مصروف جديد"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>عنوان المصروف</Label>
            <Input
              required
              placeholder="مثال: فاتورة كهرباء المحل"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>التصنيف</Label>
              <Select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as ExpenseCategory })
                }
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>المبلغ (ج.م)</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amountEgp}
                onChange={(e) => setForm({ ...form, amountEgp: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>التاريخ</Label>
            <Input
              type="date"
              dir="ltr"
              value={form.expenseDate}
              onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.deductFromCash}
              onChange={(e) =>
                setForm({ ...form, deductFromCash: e.target.checked })
              }
              className="rounded border-[var(--border-color)]"
            />
            خصم المبلغ من رصيد الكاش في المحل
          </label>
          <div>
            <Label>ملاحظات (اختياري)</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              حفظ المصروف
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

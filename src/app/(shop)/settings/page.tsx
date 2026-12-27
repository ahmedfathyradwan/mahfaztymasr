"use client";

import * as React from "react";
import { Loader2, Lock, Plus, Save, Settings, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Select,
} from "@/components/ui/primitives";
import {
  BUILT_IN_PROVIDERS,
  SELECTABLE_TRANSACTION_TYPES,
  TRANSACTION_TYPE_LABELS,
  type TransactionType,
} from "@/lib/constants";
import { formatEGP } from "@/lib/money";

interface RuleItem {
  _id: string;
  providerCode: string;
  transactionType: Exclude<TransactionType, "reversal">;
  mode: "fixed" | "percentage" | "tiered";
  fixedPiastres: number;
  percentageBps: number;
  minPiastres: number;
  maxPiastres: number | null;
  transactionCostPiastres: number;
  isActive: boolean;
}

export default function SettingsPage() {
  const [rules, setRules] = React.useState<RuleItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [savingRule, setSavingRule] = React.useState(false);
  const [savingPass, setSavingPass] = React.useState(false);
  const [savingShop, setSavingShop] = React.useState(false);

  const [ruleForm, setRuleForm] = React.useState({
    providerCode: "*",
    transactionType: "cash_withdrawal" as Exclude<TransactionType, "reversal">,
    mode: "percentage" as "fixed" | "percentage",
    fixedEgp: "0",
    percentage: "1",
    minEgp: "5",
    maxEgp: "",
    transactionCostEgp: "0",
  });

  const [shopForm, setShopForm] = React.useState({
    name: "",
    phone: "",
    address: "",
    lowBalanceThresholdEgp: "1000",
  });

  const [passForm, setPassForm] = React.useState({
    currentPassword: "",
    newPassword: "",
  });

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const [rRes, sRes] = await Promise.all([
        fetch("/api/commission-rules"),
        fetch("/api/settings"),
      ]);
      if (rRes.ok) {
        const rData = await rRes.json();
        setRules(rData.rules || []);
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData.shop) {
          setShopForm({
            name: sData.shop.name || "",
            phone: sData.shop.phone || "",
            address: sData.shop.address || "",
            lowBalanceThresholdEgp: String(
              (sData.shop.lowBalanceThresholdPiastres ?? 100000) / 100
            ),
          });
        }
      }
    } catch {
      toast.error("تعذر تحميل الإعدادات");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveRule(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSavingRule(true);
      const res = await fetch("/api/commission-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerCode: ruleForm.providerCode,
          transactionType: ruleForm.transactionType,
          mode: ruleForm.mode,
          fixedEgp: Number(ruleForm.fixedEgp || 0),
          percentage: Number(ruleForm.percentage || 0),
          minEgp: Number(ruleForm.minEgp || 0),
          maxEgp: ruleForm.maxEgp ? Number(ruleForm.maxEgp) : undefined,
          transactionCostEgp: Number(ruleForm.transactionCostEgp || 0),
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر حفظ قاعدة العمولة");
        return;
      }
      toast.success("تم حفظ قاعدة العمولة بنجاح");
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSavingRule(false);
    }
  }

  async function handleSaveShop(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSavingShop(true);
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: shopForm.name,
          phone: shopForm.phone,
          address: shopForm.address,
          lowBalanceThresholdEgp: Number(shopForm.lowBalanceThresholdEgp || 0),
        }),
      });
      if (!res.ok) {
        toast.error("تعذر حفظ إعدادات المحل");
        return;
      }
      toast.success("تم تحديث إعدادات المحل");
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSavingShop(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSavingPass(true);
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(passForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تغيير كلمة المرور");
        return;
      }
      toast.success("تم تغيير كلمة المرور بنجاح");
      setPassForm({ currentPassword: "", newPassword: "" });
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSavingPass(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">الإعدادات وقواعد العمولات</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          إعداد قواعد الحساب التلقائي للعمولات وبيانات المحل وكلمة المرور
        </p>
      </div>

      {/* Commission Rules */}
      <Card className="p-5 space-y-5">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-emerald-500" />
            قواعد حساب العمولات التلقائية
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            تُستخدم هذه القواعد تلقائياً عند إضافة أي عملية جديدة، ويمكنك دائماً تعديل العمولة يدوياً قبل الحفظ
          </p>
        </div>

        <form onSubmit={handleSaveRule} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl bg-[var(--bg-muted)] p-4">
          <div>
            <Label>مزود المحفظة</Label>
            <Select
              value={ruleForm.providerCode}
              onChange={(e) =>
                setRuleForm({ ...ruleForm, providerCode: e.target.value })
              }
            >
              <option value="*">جميع المزودين (افتراضي)</option>
              {BUILT_IN_PROVIDERS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.nameAr}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>نوع العملية</Label>
            <Select
              value={ruleForm.transactionType}
              onChange={(e) =>
                setRuleForm({
                  ...ruleForm,
                  transactionType: e.target.value as Exclude<TransactionType, "reversal">,
                })
              }
            >
              {SELECTABLE_TRANSACTION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TRANSACTION_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>طريقة الحساب</Label>
            <Select
              value={ruleForm.mode}
              onChange={(e) =>
                setRuleForm({
                  ...ruleForm,
                  mode: e.target.value as "fixed" | "percentage",
                })
              }
            >
              <option value="percentage">نسبة مئوية (%)</option>
              <option value="fixed">مبلغ ثابت (ج.م)</option>
            </Select>
          </div>
          {ruleForm.mode === "percentage" ? (
            <div>
              <Label>النسبة (%)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={ruleForm.percentage}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, percentage: e.target.value })
                }
              />
            </div>
          ) : (
            <div>
              <Label>القيمة الثابتة (ج.م)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={ruleForm.fixedEgp}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, fixedEgp: e.target.value })
                }
              />
            </div>
          )}
          <div>
            <Label>الحد الأدنى (ج.م)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={ruleForm.minEgp}
              onChange={(e) => setRuleForm({ ...ruleForm, minEgp: e.target.value })}
            />
          </div>
          <div>
            <Label>الحد الأقصى (اختياري)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={ruleForm.maxEgp}
              onChange={(e) => setRuleForm({ ...ruleForm, maxEgp: e.target.value })}
            />
          </div>
          <div>
            <Label>تكلفة العملية (ج.م)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={ruleForm.transactionCostEgp}
              onChange={(e) =>
                setRuleForm({ ...ruleForm, transactionCostEgp: e.target.value })
              }
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={savingRule}>
              {savingRule ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              حفظ القاعدة
            </Button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                <th className="py-2.5 px-3 text-right">المزود</th>
                <th className="py-2.5 px-3 text-right">نوع العملية</th>
                <th className="py-2.5 px-3 text-right">القيمة</th>
                <th className="py-2.5 px-3 text-right">الحد الأدنى / الأقصى</th>
                <th className="py-2.5 px-3 text-right">التكلفة</th>
              </tr>
            </thead>
            <tbody>
              {rules.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-xs text-[var(--text-secondary)]"
                  >
                    لا توجد قواعد عمولات محفوظة بعد. سيتم الإدخال يدوياً حتى تضيف قاعدة.
                  </td>
                </tr>
              ) : (
                rules.map((r) => (
                  <tr
                    key={r._id}
                    className="border-b border-[var(--border-color)] last:border-0 text-xs"
                  >
                    <td className="py-2.5 px-3 font-semibold">
                      {r.providerCode === "*" ? "جميع المزودين" : r.providerCode}
                    </td>
                    <td className="py-2.5 px-3">
                      {TRANSACTION_TYPE_LABELS[r.transactionType]}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge variant="success">
                        {r.mode === "fixed"
                          ? formatEGP(r.fixedPiastres)
                          : `${(r.percentageBps / 100).toFixed(2)}%`}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-secondary)] tabular-nums">
                      {formatEGP(r.minPiastres, { decimals: false })} /{" "}
                      {r.maxPiastres
                        ? formatEGP(r.maxPiastres, { decimals: false })
                        : "بلا حد"}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {formatEGP(r.transactionCostPiastres)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Shop Settings */}
        <Card className="p-5">
          <h2 className="text-base font-bold mb-4 flex items-center gap-2">
            <Settings className="h-4.5 w-4.5" />
            بيانات المحل
          </h2>
          <form onSubmit={handleSaveShop} className="space-y-4">
            <div>
              <Label>اسم المحل</Label>
              <Input
                value={shopForm.name}
                onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
              />
            </div>
            <div>
              <Label>رقم الهاتف</Label>
              <Input
                dir="ltr"
                value={shopForm.phone}
                onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>العنوان</Label>
              <Input
                value={shopForm.address}
                onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
              />
            </div>
            <div>
              <Label>حد التنبيه الافتراضي للرصيد المنخفض (ج.م)</Label>
              <Input
                type="number"
                min="0"
                value={shopForm.lowBalanceThresholdEgp}
                onChange={(e) =>
                  setShopForm({ ...shopForm, lowBalanceThresholdEgp: e.target.value })
                }
              />
            </div>
            <Button type="submit" disabled={savingShop}>
              {savingShop ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              حفظ البيانات
            </Button>
          </form>
        </Card>

        {/* Change Password */}
        <Card className="p-5">
          <h2 className="text-base font-bold mb-4 flex items-center gap-2">
            <Lock className="h-4.5 w-4.5" />
            تغيير كلمة المرور
          </h2>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <Label>كلمة المرور الحالية</Label>
              <Input
                type="password"
                dir="ltr"
                required
                value={passForm.currentPassword}
                onChange={(e) =>
                  setPassForm({ ...passForm, currentPassword: e.target.value })
                }
              />
            </div>
            <div>
              <Label>كلمة المرور الجديدة</Label>
              <Input
                type="password"
                dir="ltr"
                minLength={6}
                required
                value={passForm.newPassword}
                onChange={(e) =>
                  setPassForm({ ...passForm, newPassword: e.target.value })
                }
              />
            </div>
            <Button type="submit" disabled={savingPass}>
              {savingPass && <Loader2 className="h-4 w-4 animate-spin" />}
              تحديث كلمة المرور
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

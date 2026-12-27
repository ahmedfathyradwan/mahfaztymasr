"use client";

import * as React from "react";
import { Edit3, Loader2, Palette, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  Select,
} from "@/components/ui/primitives";
import { WalletIcon } from "@/components/wallet-badge";
import { formatEGP } from "@/lib/money";

interface ProviderItem {
  _id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  color: string;
  secondaryColor: string;
  defaultMonthlyLimitPiastres: number;
  isSystem: boolean;
}

interface WalletItem {
  _id: string;
  providerCode: string;
  providerNameAr: string;
  displayName: string;
  phoneNumber: string;
  openingBalancePiastres: number;
  currentBalancePiastres: number;
  monthlyLimitPiastres: number;
  lowBalanceThresholdPiastres: number;
  color: string;
  secondaryColor: string;
  status: "active" | "inactive";
  currentCycle: {
    monthKey: string;
    usedPiastres: number;
    remainingPiastres: number;
    usagePercent: number;
    transactionCount: number;
  };
}

export default function WalletsPage() {
  const [wallets, setWallets] = React.useState<WalletItem[]>([]);
  const [providers, setProviders] = React.useState<ProviderItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [providerOpen, setProviderOpen] = React.useState(false);
  const [editWallet, setEditWallet] = React.useState<WalletItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<WalletItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    providerCode: "vodafone_cash",
    displayName: "",
    phoneNumber: "",
    openingBalanceEgp: "0",
    monthlyLimitEgp: "200000",
    lowBalanceThresholdEgp: "1000",
  });

  const [providerForm, setProviderForm] = React.useState({
    nameAr: "",
    nameEn: "",
    color: "#0EA5E9",
    defaultMonthlyLimitEgp: "200000",
  });

  const [editForm, setEditForm] = React.useState({
    displayName: "",
    phoneNumber: "",
    currentBalanceEgp: "0",
    shopPassword: "",
    monthlyLimitEgp: "200000",
    lowBalanceThresholdEgp: "1000",
  });

  const loadData = React.useCallback(async () => {
    try {
      const [wRes, pRes] = await Promise.all([
        fetch("/api/wallets"),
        fetch("/api/providers"),
      ]);
      const wData = await wRes.json();
      const pData = await pRes.json();
      if (wRes.ok) setWallets(wData.wallets || []);
      if (pRes.ok) setProviders(pData.providers || []);
    } catch {
      toast.error("حدث خطأ أثناء تحميل المحافظ");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateWallet(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          openingBalanceEgp: Number(form.openingBalanceEgp || 0),
          monthlyLimitEgp: Number(form.monthlyLimitEgp || 0),
          lowBalanceThresholdEgp: Number(form.lowBalanceThresholdEgp || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر إضافة المحفظة");
        return;
      }
      toast.success("تمت إضافة المحفظة بنجاح");
      setCreateOpen(false);
      setForm({
        providerCode: providers[0]?.code || "vodafone_cash",
        displayName: "",
        phoneNumber: "",
        openingBalanceEgp: "0",
        monthlyLimitEgp: "200000",
        lowBalanceThresholdEgp: "1000",
      });
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateProvider(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...providerForm,
          defaultMonthlyLimitEgp: Number(providerForm.defaultMonthlyLimitEgp || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر إضافة المزود");
        return;
      }
      toast.success("تمت إضافة مزود محفظة مخصص");
      setProviderOpen(false);
      setProviderForm({
        nameAr: "",
        nameEn: "",
        color: "#0EA5E9",
        defaultMonthlyLimitEgp: "200000",
      });
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  function openEdit(w: WalletItem) {
    setEditWallet(w);
    setEditForm({
      displayName: w.displayName,
      phoneNumber: w.phoneNumber || "",
      currentBalanceEgp: String(w.currentBalancePiastres / 100),
      shopPassword: "",
      monthlyLimitEgp: String(w.monthlyLimitPiastres / 100),
      lowBalanceThresholdEgp: String(w.lowBalanceThresholdPiastres / 100),
    });
  }

  async function handleEditWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!editWallet) return;
    const balanceChanged =
      Math.round(Number(editForm.currentBalanceEgp || 0) * 100) !==
      editWallet.currentBalancePiastres;
    if (balanceChanged && !editForm.shopPassword.trim()) {
      toast.error("يرجى إدخال كلمة مرور المحل لتأكيد تعديل الرصيد");
      return;
    }
    try {
      setSaving(true);
      const res = await fetch(`/api/wallets/${editWallet._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: editForm.displayName,
          phoneNumber: editForm.phoneNumber,
          currentBalanceEgp: Number(editForm.currentBalanceEgp || 0),
          shopPassword: balanceChanged ? editForm.shopPassword : undefined,
          monthlyLimitEgp: Number(editForm.monthlyLimitEgp || 0),
          lowBalanceThresholdEgp: Number(editForm.lowBalanceThresholdEgp || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تحديث المحفظة");
        return;
      }
      toast.success("تم تحديث بيانات المحفظة");
      setEditWallet(null);
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteWallet() {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/wallets/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر حذف المحفظة");
        return;
      }
      toast.success("تم حذف المحفظة بنجاح");
      setDeleteTarget(null);
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">المحافظ الإلكترونية</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            إدارة الأرصدة الافتتاحية والحدود الشهرية ومزودي المحافظ
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setProviderOpen(true)}>
            <Palette className="h-4 w-4" />
            مزود مخصص
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            إضافة محفظة
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex h-60 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
        </div>
      ) : wallets.length === 0 ? (
        <Card className="p-12 text-center">
          <Wallet className="h-10 w-10 mx-auto mb-3 text-[var(--text-secondary)] opacity-50" />
          <p className="text-base font-bold">لا توجد محافظ مضافة بعد</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            ابدأ بإضافة محفظة فودافون كاش أو أورنج كاش أو اتصالات كاش أو إنستاباي
          </p>
          <Button className="mt-4" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            إضافة أول محفظة
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {wallets.map((w) => {
            const isInstaPay = w.providerCode.toLowerCase().includes("instapay");
            return (
              <Card key={w._id} className="overflow-hidden">
                <div
                  className="h-2 w-full"
                  style={{
                    background: isInstaPay
                      ? `linear-gradient(90deg, ${w.color} 0%, ${w.secondaryColor} 100%)`
                      : w.color,
                  }}
                />
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <WalletIcon
                        providerCode={w.providerCode}
                        color={w.color}
                        secondaryColor={w.secondaryColor}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold truncate">{w.displayName}</h3>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {w.providerNameAr} {w.phoneNumber ? `• ${w.phoneNumber}` : ""}
                        </p>
                      </div>
                    </div>
                    <Badge variant={w.status === "active" ? "success" : "muted"}>
                      {w.status === "active" ? "نشطة" : "معطلة"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--bg-muted)] p-3">
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">الرصيد الحالي</p>
                      <p className="text-lg font-extrabold tabular-nums">
                        {formatEGP(w.currentBalancePiastres)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">الرصيد الافتتاحي</p>
                      <p className="text-sm font-bold tabular-nums text-[var(--text-secondary)]">
                        {formatEGP(w.openingBalancePiastres)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">
                        الاستهلاك الشهري ({w.currentCycle.monthKey})
                      </span>
                      <span className="font-bold tabular-nums">
                        {w.currentCycle.usagePercent}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${w.currentCycle.usagePercent}%`,
                          backgroundColor:
                            w.currentCycle.usagePercent >= 90
                              ? "#EF4444"
                              : w.currentCycle.usagePercent >= 75
                              ? "#F59E0B"
                              : w.color,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                      <span>المستخدم: {formatEGP(w.currentCycle.usedPiastres, { decimals: false })}</span>
                      <span>المتبقي: {formatEGP(w.currentCycle.remainingPiastres, { decimals: false })}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
                    <Button size="sm" variant="outline" onClick={() => openEdit(w)}>
                      <Edit3 className="h-3.5 w-3.5" />
                      تعديل
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setDeleteTarget(w)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف المحفظة
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Wallet Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="إضافة محفظة إلكترونية جديدة"
      >
        <form onSubmit={handleCreateWallet} className="space-y-4">
          <div>
            <Label>مزود المحفظة</Label>
            <Select
              value={form.providerCode}
              onChange={(e) => {
                const code = e.target.value;
                const found = providers.find((p) => p.code === code);
                setForm({
                  ...form,
                  providerCode: code,
                  monthlyLimitEgp: found
                    ? String(found.defaultMonthlyLimitPiastres / 100)
                    : form.monthlyLimitEgp,
                });
              }}
            >
              {providers.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.nameAr} {p.nameEn ? `(${p.nameEn})` : ""}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>اسم المحفظة (للعرض)</Label>
              <Input
                required
                placeholder="مثال: فودافون كاش الرئيسي"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              />
            </div>
            <div>
              <Label>رقم المحفظة / الحساب (اختياري)</Label>
              <Input
                dir="ltr"
                placeholder="010xxxxxxxx"
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label>الرصيد الافتتاحي (ج.م)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.openingBalanceEgp}
                onChange={(e) => setForm({ ...form, openingBalanceEgp: e.target.value })}
              />
            </div>
            <div>
              <Label>الحد الشهري (ج.م)</Label>
              <Input
                type="number"
                min="0"
                required
                value={form.monthlyLimitEgp}
                onChange={(e) => setForm({ ...form, monthlyLimitEgp: e.target.value })}
              />
            </div>
            <div>
              <Label>تنبيه الرصيد المنخفض</Label>
              <Input
                type="number"
                min="0"
                value={form.lowBalanceThresholdEgp}
                onChange={(e) =>
                  setForm({ ...form, lowBalanceThresholdEgp: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              حفظ المحفظة
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Wallet Modal */}
      <Modal
        open={Boolean(editWallet)}
        onClose={() => setEditWallet(null)}
        title={`تعديل محفظة: ${editWallet?.displayName || ""}`}
      >
        <form onSubmit={handleEditWallet} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>اسم المحفظة</Label>
              <Input
                required
                value={editForm.displayName}
                onChange={(e) =>
                  setEditForm({ ...editForm, displayName: e.target.value })
                }
              />
            </div>
            <div>
              <Label>رقم المحفظة</Label>
              <Input
                dir="ltr"
                value={editForm.phoneNumber}
                onChange={(e) =>
                  setEditForm({ ...editForm, phoneNumber: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>رصيد المحفظة الحالي (ج.م)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                className="tabular-nums font-bold"
                value={editForm.currentBalanceEgp}
                onChange={(e) =>
                  setEditForm({ ...editForm, currentBalanceEgp: e.target.value })
                }
              />
            </div>
            <div>
              <Label>كلمة مرور المحل (مطلوبة عند تعديل الرصيد)</Label>
              <Input
                type="password"
                dir="ltr"
                placeholder="••••••••"
                required={
                  Boolean(editWallet) &&
                  Math.round(Number(editForm.currentBalanceEgp || 0) * 100) !==
                    editWallet!.currentBalancePiastres
                }
                value={editForm.shopPassword}
                onChange={(e) =>
                  setEditForm({ ...editForm, shopPassword: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>الحد الشهري (ج.م)</Label>
              <Input
                type="number"
                min="0"
                required
                value={editForm.monthlyLimitEgp}
                onChange={(e) =>
                  setEditForm({ ...editForm, monthlyLimitEgp: e.target.value })
                }
              />
            </div>
            <div>
              <Label>تنبيه الرصيد المنخفض (ج.م)</Label>
              <Input
                type="number"
                min="0"
                value={editForm.lowBalanceThresholdEgp}
                onChange={(e) =>
                  setEditForm({ ...editForm, lowBalanceThresholdEgp: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <Button type="button" variant="outline" onClick={() => setEditWallet(null)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              حفظ التعديلات
            </Button>
          </div>
        </form>
      </Modal>

      {/* Custom Provider Modal */}
      <Modal
        open={providerOpen}
        onClose={() => setProviderOpen(false)}
        title="إضافة مزود محفظة مخصص"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateProvider} className="space-y-4">
          <div>
            <Label>اسم المزود (بالعربية)</Label>
            <Input
              required
              placeholder="مثال: وي باي"
              value={providerForm.nameAr}
              onChange={(e) =>
                setProviderForm({ ...providerForm, nameAr: e.target.value })
              }
            />
          </div>
          <div>
            <Label>الاسم بالإنجليزية (اختياري)</Label>
            <Input
              dir="ltr"
              placeholder="WE Pay"
              value={providerForm.nameEn}
              onChange={(e) =>
                setProviderForm({ ...providerForm, nameEn: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>اللون المميز</Label>
              <Input
                type="color"
                value={providerForm.color}
                onChange={(e) =>
                  setProviderForm({ ...providerForm, color: e.target.value })
                }
                className="h-10 p-1 cursor-pointer"
              />
            </div>
            <div>
              <Label>الحد الشهري الافتراضي</Label>
              <Input
                type="number"
                min="0"
                value={providerForm.defaultMonthlyLimitEgp}
                onChange={(e) =>
                  setProviderForm({
                    ...providerForm,
                    defaultMonthlyLimitEgp: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProviderOpen(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              إضافة المزود
            </Button>
          </div>
        </form>
      </Modal>
      {/* Delete Wallet Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="تأكيد حذف المحفظة"
        description="هل أنت متأكد من حذف هذه المحفظة؟ لا يمكن التراجع عن هذه الخطوة."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs space-y-1">
            <p className="font-bold text-red-600 dark:text-red-400">
              {deleteTarget?.displayName}
            </p>
            <p className="text-[var(--text-secondary)]">
              الرصيد الحالي:{" "}
              {deleteTarget ? formatEGP(deleteTarget.currentBalancePiastres) : ""}
            </p>
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDeleteWallet}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              حذف نهائي
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

"use client";

import * as React from "react";
import { Loader2, Lock, Save, Settings } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Label } from "@/components/ui/primitives";

export default function SettingsPage() {
  const [loading, setLoading] = React.useState(true);
  const [savingPass, setSavingPass] = React.useState(false);
  const [savingShop, setSavingShop] = React.useState(false);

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
      const sRes = await fetch("/api/settings");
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
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold">الإعدادات</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
          تحديث بيانات المحل وتغيير كلمة المرور
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Shop Settings */}
        <Card className="p-4 sm:p-5">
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
            <Button type="submit" disabled={savingShop} className="w-full sm:w-auto">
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
        <Card className="p-4 sm:p-5">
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
            <Button type="submit" disabled={savingPass} className="w-full sm:w-auto">
              {savingPass && <Loader2 className="h-4 w-4 animate-spin" />}
              تحديث كلمة المرور
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

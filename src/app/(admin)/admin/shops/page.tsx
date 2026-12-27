"use client";

import * as React from "react";
import {
  CheckCircle2,
  Edit3,
  KeyRound,
  Loader2,
  PauseCircle,
  Plus,
  Search,
  Store,
  Trash2,
} from "lucide-react";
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
import { formatEGP } from "@/lib/money";
import { formatArabicDate } from "@/lib/utils";

interface ShopItem {
  _id: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  status: "active" | "suspended";
  currentCashPiastres: number;
  walletCount: number;
  transactionCount: number;
  owner: { username: string; name: string; isActive: boolean } | null;
  subscription: {
    planName: string;
    pricePiastres: number;
    endDate: string;
    status: "active" | "expired" | "cancelled";
    maxWallets: number;
  } | null;
}

export default function AdminShopsPage() {
  const [shops, setShops] = React.useState<ShopItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editShop, setEditShop] = React.useState<ShopItem | null>(null);
  const [resetShop, setResetShop] = React.useState<ShopItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ShopItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [createForm, setCreateForm] = React.useState({
    name: "",
    ownerName: "",
    username: "",
    password: "",
    phone: "",
    address: "",
    openingCashEgp: "0",
    planName: "الباقة القياسية",
    priceEgp: "300",
    subscriptionDays: "30",
    maxWallets: "20",
  });

  const [editForm, setEditForm] = React.useState({
    name: "",
    ownerName: "",
    phone: "",
    planName: "",
    priceEgp: "0",
    endDate: "",
    subscriptionStatus: "active",
    maxWallets: "20",
  });

  const [newPassword, setNewPassword] = React.useState("");

  const loadShops = React.useCallback(async () => {
    try {
      setLoading(true);
      const q = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await fetch(`/api/admin/shops${q}`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تحميل المحلات");
        return;
      }
      setShops(data.shops || []);
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    loadShops();
  }, [loadShops]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/admin/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...createForm,
          openingCashEgp: Number(createForm.openingCashEgp || 0),
          priceEgp: Number(createForm.priceEgp || 0),
          subscriptionDays: Number(createForm.subscriptionDays || 30),
          maxWallets: Number(createForm.maxWallets || 20),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر إنشاء حساب المحل");
        return;
      }
      toast.success("تم إنشاء حساب المحل بنجاح");
      setCreateOpen(false);
      setCreateForm({
        name: "",
        ownerName: "",
        username: "",
        password: "",
        phone: "",
        address: "",
        openingCashEgp: "0",
        planName: "الباقة القياسية",
        priceEgp: "300",
        subscriptionDays: "30",
        maxWallets: "20",
      });
      loadShops();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  function openEdit(shop: ShopItem) {
    setEditShop(shop);
    setEditForm({
      name: shop.name,
      ownerName: shop.ownerName,
      phone: shop.phone || "",
      planName: shop.subscription?.planName || "الباقة القياسية",
      priceEgp: String((shop.subscription?.pricePiastres ?? 0) / 100),
      endDate: shop.subscription?.endDate
        ? new Date(shop.subscription.endDate).toISOString().slice(0, 10)
        : "",
      subscriptionStatus: shop.subscription?.status || "active",
      maxWallets: String(shop.subscription?.maxWallets ?? 20),
    });
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editShop) return;
    try {
      setSaving(true);
      const res = await fetch(`/api/admin/shops/${editShop._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          ownerName: editForm.ownerName,
          phone: editForm.phone,
          planName: editForm.planName,
          priceEgp: Number(editForm.priceEgp || 0),
          endDate: editForm.endDate || undefined,
          subscriptionStatus: editForm.subscriptionStatus,
          maxWallets: Number(editForm.maxWallets || 20),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تحديث بيانات المحل");
        return;
      }
      toast.success("تم تحديث بيانات المحل بنجاح");
      setEditShop(null);
      loadShops();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(shop: ShopItem) {
    const nextStatus = shop.status === "active" ? "suspended" : "active";
    try {
      const res = await fetch(`/api/admin/shops/${shop._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تحديث الحالة");
        return;
      }
      toast.success(
        nextStatus === "active" ? "تم تفعيل حساب المحل" : "تم إيقاف حساب المحل"
      );
      loadShops();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetShop || newPassword.length < 6) {
      toast.error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
      return;
    }
    try {
      setSaving(true);
      const res = await fetch(`/api/admin/shops/${resetShop._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر إعادة تعيين كلمة المرور");
        return;
      }
      toast.success("تم إعادة تعيين كلمة المرور بنجاح");
      setResetShop(null);
      setNewPassword("");
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteShop() {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/shops/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر حذف حساب المحل");
        return;
      }
      toast.success("تم حذف حساب المحل وجميع بياناته بنجاح");
      setDeleteTarget(null);
      loadShops();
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
          <h1 className="text-2xl font-extrabold">المحلات والاشتراكات</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            إنشاء وإدارة حسابات المحلات والباقات وتواريخ الانتهاء
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          إنشاء محل جديد
        </Button>
      </div>

      <Card className="p-4">
        <div className="relative max-w-sm">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <Input
            placeholder="ابحث باسم المحل أو المالك أو الهاتف..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pr-9"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                <th className="py-3 px-4 text-right font-semibold">المحل</th>
                <th className="py-3 px-4 text-right font-semibold">اسم المستخدم</th>
                <th className="py-3 px-4 text-right font-semibold">الباقة والانتهاء</th>
                <th className="py-3 px-4 text-right font-semibold">المحافظ / العمليات</th>
                <th className="py-3 px-4 text-right font-semibold">الكاش الحالي</th>
                <th className="py-3 px-4 text-right font-semibold">الحالة</th>
                <th className="py-3 px-4 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-500" />
                  </td>
                </tr>
              ) : shops.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-sm text-[var(--text-secondary)]"
                  >
                    <Store className="h-8 w-8 mx-auto mb-2 opacity-40" />
                    لا توجد محلات مسجلة بعد
                  </td>
                </tr>
              ) : (
                shops.map((shop) => (
                  <tr
                    key={shop._id}
                    className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-muted)]/40"
                  >
                    <td className="py-3 px-4">
                      <p className="font-bold">{shop.name}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {shop.ownerName} {shop.phone ? `• ${shop.phone}` : ""}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs" dir="ltr">
                      {shop.owner?.username || "-"}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-semibold">
                        {shop.subscription?.planName || "-"}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        ينتهي:{" "}
                        {shop.subscription?.endDate
                          ? formatArabicDate(shop.subscription.endDate)
                          : "-"}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      {shop.walletCount} محفظة • {shop.transactionCount} عملية
                    </td>
                    <td className="py-3 px-4 text-xs font-bold tabular-nums">
                      {formatEGP(shop.currentCashPiastres)}
                    </td>
                    <td className="py-3 px-4">
                      {shop.status === "active" ? (
                        <Badge variant="success">نشط</Badge>
                      ) : (
                        <Badge variant="danger">موقوف</Badge>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(shop)}
                          title="تعديل"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResetShop(shop);
                            setNewPassword("");
                          }}
                          title="إعادة تعيين كلمة المرور"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant={shop.status === "active" ? "destructive" : "success"}
                          onClick={() => toggleStatus(shop)}
                          title={shop.status === "active" ? "إيقاف" : "تفعيل"}
                        >
                          {shop.status === "active" ? (
                            <PauseCircle className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeleteTarget(shop)}
                          title="حذف حساب المحل"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Shop Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="إنشاء حساب محل جديد"
        description="سيتم إنشاء حساب المحل وحساب صاحبه والاشتراك مع عزل كامل للبيانات"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>اسم المحل</Label>
              <Input
                required
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              />
            </div>
            <div>
              <Label>اسم صاحب المحل</Label>
              <Input
                required
                value={createForm.ownerName}
                onChange={(e) =>
                  setCreateForm({ ...createForm, ownerName: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>اسم المستخدم (إنجليزي)</Label>
              <Input
                required
                dir="ltr"
                placeholder="example_shop"
                value={createForm.username}
                onChange={(e) =>
                  setCreateForm({ ...createForm, username: e.target.value })
                }
              />
            </div>
            <div>
              <Label>كلمة المرور المبدئية</Label>
              <Input
                required
                type="password"
                dir="ltr"
                minLength={6}
                value={createForm.password}
                onChange={(e) =>
                  setCreateForm({ ...createForm, password: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>رقم الهاتف</Label>
              <Input
                dir="ltr"
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>الرصيد النقدي الافتتاحي (ج.م)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={createForm.openingCashEgp}
                onChange={(e) =>
                  setCreateForm({ ...createForm, openingCashEgp: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label>اسم الباقة</Label>
              <Input
                value={createForm.planName}
                onChange={(e) =>
                  setCreateForm({ ...createForm, planName: e.target.value })
                }
              />
            </div>
            <div>
              <Label>السعر (ج.م)</Label>
              <Input
                type="number"
                min="0"
                value={createForm.priceEgp}
                onChange={(e) =>
                  setCreateForm({ ...createForm, priceEgp: e.target.value })
                }
              />
            </div>
            <div>
              <Label>مدة الاشتراك (يوم)</Label>
              <Input
                type="number"
                min="1"
                value={createForm.subscriptionDays}
                onChange={(e) =>
                  setCreateForm({ ...createForm, subscriptionDays: e.target.value })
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
              إنشاء الحساب
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Shop Modal */}
      <Modal
        open={Boolean(editShop)}
        onClose={() => setEditShop(null)}
        title={`تعديل بيانات: ${editShop?.name || ""}`}
      >
        <form onSubmit={handleEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>اسم المحل</Label>
              <Input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div>
              <Label>اسم صاحب المحل</Label>
              <Input
                required
                value={editForm.ownerName}
                onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>اسم الباقة</Label>
              <Input
                value={editForm.planName}
                onChange={(e) => setEditForm({ ...editForm, planName: e.target.value })}
              />
            </div>
            <div>
              <Label>تاريخ انتهاء الاشتراك</Label>
              <Input
                type="date"
                dir="ltr"
                value={editForm.endDate}
                onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>حالة الاشتراك</Label>
              <Select
                value={editForm.subscriptionStatus}
                onChange={(e) =>
                  setEditForm({ ...editForm, subscriptionStatus: e.target.value })
                }
              >
                <option value="active">نشط</option>
                <option value="expired">منتهي</option>
                <option value="cancelled">ملغي</option>
              </Select>
            </div>
            <div>
              <Label>الحد الأقصى للمحافظ</Label>
              <Input
                type="number"
                min="1"
                value={editForm.maxWallets}
                onChange={(e) =>
                  setEditForm({ ...editForm, maxWallets: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <Button type="button" variant="outline" onClick={() => setEditShop(null)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              حفظ التغييرات
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetShop)}
        onClose={() => setResetShop(null)}
        title={`إعادة تعيين كلمة المرور: ${resetShop?.owner?.username || ""}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <Label>كلمة المرور الجديدة</Label>
            <Input
              type="password"
              dir="ltr"
              minLength={6}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setResetShop(null)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              تحديث كلمة المرور
            </Button>
          </div>
        </form>
      </Modal>
      {/* Delete Shop Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="تأكيد حذف حساب المحل"
        description="سيتم حذف حساب المحل والمستخدم والمحافظ وجميع العمليات والبيانات المرتبطة به نهائياً."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs space-y-1">
            <p className="font-bold text-red-600 dark:text-red-400">
              {deleteTarget?.name}
            </p>
            <p className="text-[var(--text-secondary)]">
              المالك: {deleteTarget?.ownerName} ({deleteTarget?.owner?.username || "-"})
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
              onClick={handleDeleteShop}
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

"use client";

import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Loader2,
  Search,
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
import { WalletIcon } from "@/components/wallet-badge";
import {
  TransactionModal,
  type SelectableWallet,
  type SendReceiveMode,
} from "@/components/transaction-modal";
import {
  SELECTABLE_TRANSACTION_TYPES,
  TRANSACTION_TYPE_LABELS,
  type TransactionType,
} from "@/lib/constants";
import { formatEGP } from "@/lib/money";
import { formatArabicDateTime } from "@/lib/utils";

interface TxItem {
  _id: string;
  type: TransactionType;
  amountPiastres: number;
  commissionPiastres: number;
  commissionSource: "auto" | "manual";
  netProfitPiastres: number;
  walletDeltaPiastres?: number;
  cashDeltaPiastres?: number;
  customerPhone: string;
  referenceNumber: string;
  notes: string;
  transactionDate: string;
  status: "completed" | "reversed";
  createdByName: string;
  walletId?: {
    _id: string;
    displayName: string;
    providerNameAr: string;
    providerCode: string;
    color: string;
  };
  destinationWalletId?: { displayName: string; providerNameAr: string } | null;
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = React.useState<TxItem[]>([]);
  const [wallets, setWallets] = React.useState<SelectableWallet[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [walletFilter, setWalletFilter] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [addOpen, setAddOpen] = React.useState(false);
  const [addMode, setAddMode] = React.useState<SendReceiveMode>("send");
  const [deleteTarget, setDeleteTarget] = React.useState<TxItem | null>(null);
  const [deletePassword, setDeletePassword] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);

  const [editTarget, setEditTarget] = React.useState<TxItem | null>(null);
  const [editAmountEgp, setEditAmountEgp] = React.useState("");
  const [editCashEgp, setEditCashEgp] = React.useState("");
  const [editPassword, setEditPassword] = React.useState("");
  const [editing, setEditing] = React.useState(false);

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: String(page), limit: "15" });
      if (search.trim()) params.set("search", search.trim());
      if (walletFilter) params.set("walletId", walletFilter);
      if (typeFilter) params.set("type", typeFilter);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const [txRes, wRes] = await Promise.all([
        fetch(`/api/transactions?${params.toString()}`),
        fetch("/api/wallets"),
      ]);
      const txData = await txRes.json();
      const wData = await wRes.json();
      if (txRes.ok) {
        setTransactions(txData.transactions || []);
        setTotalPages(txData.pagination?.totalPages ?? 1);
      }
      if (wRes.ok) {
        setWallets(wData.wallets || []);
      }
    } catch {
      toast.error("حدث خطأ أثناء تحميل العمليات");
    } finally {
      setLoading(false);
    }
  }, [page, search, walletFilter, typeFilter, fromDate, toDate]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  function openEditModal(tx: TxItem) {
    setEditTarget(tx);
    setEditAmountEgp(String(tx.amountPiastres / 100));
    const absCash = Math.abs(
      tx.cashDeltaPiastres ??
        (tx.type === "send"
          ? tx.amountPiastres + tx.commissionPiastres
          : tx.amountPiastres - tx.commissionPiastres)
    );
    setEditCashEgp(String(absCash / 100));
    setEditPassword("");
  }

  async function handleEditTx(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    const amt = Number(editAmountEgp);
    const cash = Number(editCashEgp);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("يرجى إدخال مبلغ صحيح أكبر من صفر");
      return;
    }
    if (!Number.isFinite(cash) || cash < 0 || editCashEgp === "") {
      toast.error("يرجى إدخال المبلغ النقدي بشكل صحيح");
      return;
    }
    if (!editPassword.trim()) {
      toast.error("يرجى إدخال كلمة مرور المحل");
      return;
    }

    try {
      setEditing(true);
      const res = await fetch(`/api/transactions/${editTarget._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountEgp: amt,
          cashAmountEgp: cash,
          shopPassword: editPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تعديل العملية");
        return;
      }
      toast.success("تم تعديل العملية وتحديث الأرصدة والربح بنجاح");
      setEditTarget(null);
      loadData();
    } catch {
      toast.error("حدث خطأ في الاتصال");
    } finally {
      setEditing(false);
    }
  }

  async function handleDeleteTx(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget) return;
    if (!deletePassword.trim()) {
      toast.error("يرجى إدخال كلمة مرور المحل");
      return;
    }
    try {
      setDeleting(true);
      const res = await fetch(`/api/transactions/${deleteTarget._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopPassword: deletePassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر حذف العملية");
        return;
      }
      toast.success("تم حذف العملية وإعادة الأرصدة بنجاح");
      setDeleteTarget(null);
      setDeletePassword("");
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
          <h1 className="text-2xl font-extrabold">العمليات المالية اليومية</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            سجل كامل غير قابل للحذف مع إمكانية التصحيح عبر العمليات العكسية
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full sm:w-auto">
          <Button
            size="lg"
            onClick={() => {
              setAddMode("send");
              setAddOpen(true);
            }}
            className="bg-orange-500 hover:bg-orange-600 text-white w-full sm:w-auto"
          >
            <ArrowUpRight className="h-4 w-4" />
            إرسال
          </Button>
          <Button
            size="lg"
            onClick={() => {
              setAddMode("receive");
              setAddOpen(true);
            }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white w-full sm:w-auto"
          >
            <ArrowDownLeft className="h-4 w-4" />
            إستلام
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <Input
            placeholder="بحث برقم العميل أو المرجع..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pr-9"
          />
        </div>
        <Select
          value={walletFilter}
          onChange={(e) => {
            setPage(1);
            setWalletFilter(e.target.value);
          }}
        >
          <option value="">كل المحافظ</option>
          {wallets.map((w) => (
            <option key={w._id} value={w._id}>
              {w.displayName}
            </option>
          ))}
        </Select>
        <Select
          value={typeFilter}
          onChange={(e) => {
            setPage(1);
            setTypeFilter(e.target.value);
          }}
        >
          <option value="">كل الأنواع</option>
          {SELECTABLE_TRANSACTION_TYPES.map((t) => (
            <option key={t} value={t}>
              {TRANSACTION_TYPE_LABELS[t]}
            </option>
          ))}
          <option value="reversal">{TRANSACTION_TYPE_LABELS.reversal}</option>
        </Select>
        <Input
          type="date"
          dir="ltr"
          value={fromDate}
          onChange={(e) => {
            setPage(1);
            setFromDate(e.target.value);
          }}
        />
        <Input
          type="date"
          dir="ltr"
          value={toDate}
          onChange={(e) => {
            setPage(1);
            setToDate(e.target.value);
          }}
        />
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                <th className="py-3 px-4 text-right font-semibold">المحفظة</th>
                <th className="py-3 px-4 text-right font-semibold">النوع</th>
                <th className="py-3 px-4 text-right font-semibold">المبلغ</th>
                <th className="py-3 px-4 text-right font-semibold">العمولة</th>
                <th className="py-3 px-4 text-right font-semibold">الهاتف / المرجع</th>
                <th className="py-3 px-4 text-right font-semibold">التاريخ</th>
                <th className="py-3 px-4 text-right font-semibold">الحالة</th>
                <th className="py-3 px-4 text-right font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-500" />
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 text-center text-sm text-[var(--text-secondary)]"
                  >
                    لا توجد عمليات مطابقة للبحث
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr
                    key={tx._id}
                    className="border-b border-[var(--border-color)] last:border-0 hover:bg-[var(--bg-muted)]/40"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <WalletIcon
                          providerCode={tx.walletId?.providerCode || "custom"}
                          color={tx.walletId?.color || "#3B82F6"}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-bold">
                            {tx.walletId?.displayName || "-"}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {tx.destinationWalletId
                              ? `← ${tx.destinationWalletId.displayName}`
                              : tx.walletId?.providerNameAr || ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {TRANSACTION_TYPE_LABELS[tx.type]}
                    </td>
                    <td className="py-3 px-4 text-xs font-extrabold tabular-nums">
                      {formatEGP(tx.amountPiastres)}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <p className="text-xs font-bold text-emerald-500">
                        {formatEGP(tx.commissionPiastres)}
                      </p>
                      <span className="text-[10px] text-[var(--text-secondary)]">
                        {tx.commissionSource === "auto" ? "تلقائي" : "يدوي"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]" dir="ltr">
                      {tx.customerPhone || tx.referenceNumber || "-"}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)] tabular-nums">
                      {formatArabicDateTime(tx.transactionDate)}
                    </td>
                    <td className="py-3 px-4">
                      {tx.type === "reversal" ? (
                        <Badge variant="info">عكسية</Badge>
                      ) : tx.status === "reversed" ? (
                        <Badge variant="danger">معكوسة</Badge>
                      ) : (
                        <Badge variant="success">مكتملة</Badge>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {tx.type !== "reversal" && tx.status === "completed" && (
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(tx)}
                            title="تعديل العملية"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-blue-500" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setDeleteTarget(tx);
                              setDeletePassword("");
                            }}
                            title="حذف العملية"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[var(--border-color)] px-4 py-3 text-xs">
          <span className="text-[var(--text-secondary)]">
            صفحة {page} من {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronRight className="h-4 w-4" />
              السابق
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              التالي
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <TransactionModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        wallets={wallets}
        defaultType={addMode}
        onSuccess={loadData}
      />

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`تعديل عملية: ${editTarget ? TRANSACTION_TYPE_LABELS[editTarget.type] : ""}`}
        description="يتطلب تعديل مبالغ العملية إدخال كلمة مرور المحل وسيتم تحديث المحفظة والكاش والربح تلقائياً"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleEditTx} className="space-y-4">
          <div className="rounded-xl bg-[var(--bg-muted)] p-3 text-xs">
            <p className="font-bold">{editTarget?.walletId?.displayName || "-"}</p>
            <p className="text-[var(--text-secondary)]">
              {editTarget ? formatArabicDateTime(editTarget.transactionDate) : ""}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <Label htmlFor="edit-tx-amount">
                {editTarget?.type === "receive"
                  ? "المبلغ الواصل على المحفظة (ج.م)"
                  : "المبلغ المحوّل من المحفظة (ج.م)"}
              </Label>
              <Input
                id="edit-tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                className="tabular-nums font-bold"
                value={editAmountEgp}
                onChange={(e) => setEditAmountEgp(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="edit-tx-cash">
                {editTarget?.type === "receive"
                  ? "المبلغ المسلّم للعميل نقدي (ج.م)"
                  : "المبلغ المدفوع من العميل (ج.م)"}
              </Label>
              <Input
                id="edit-tx-cash"
                type="number"
                step="0.01"
                min="0"
                required
                className="tabular-nums font-bold"
                value={editCashEgp}
                onChange={(e) => setEditCashEgp(e.target.value)}
              />
            </div>
          </div>

          {editAmountEgp !== "" && editCashEgp !== "" && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-xs">
              <span className="font-bold">صافي الربح الجديد</span>
              <span className="text-sm font-extrabold tabular-nums text-emerald-500">
                {(
                  editTarget?.type === "receive"
                    ? Number(editAmountEgp) - Number(editCashEgp)
                    : Number(editCashEgp) - Number(editAmountEgp)
                ).toFixed(2)}{" "}
                ج.م
              </span>
            </div>
          )}

          <div>
            <Label htmlFor="edit-tx-password">كلمة مرور المحل</Label>
            <Input
              id="edit-tx-password"
              type="password"
              dir="ltr"
              placeholder="••••••••"
              required
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditTarget(null)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={editing}>
              {editing && <Loader2 className="h-4 w-4 animate-spin" />}
              حفظ التعديل
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="حذف العملية المالية"
        description="سيتم حذف العملية وإعادة أرصدة المحفظة والكاش وصافي الربح كما كانت قبلها."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDeleteTx} className="space-y-4">
          <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs space-y-1">
            <p className="font-bold text-red-600 dark:text-red-400">
              {deleteTarget ? TRANSACTION_TYPE_LABELS[deleteTarget.type] : ""} —{" "}
              {deleteTarget ? formatEGP(deleteTarget.amountPiastres) : ""}
            </p>
            <p className="text-[var(--text-secondary)]">
              المحفظة: {deleteTarget?.walletId?.displayName}
            </p>
          </div>
          <div>
            <Label htmlFor="delete-tx-password">كلمة مرور المحل</Label>
            <Input
              id="delete-tx-password"
              type="password"
              dir="ltr"
              placeholder="••••••••"
              required
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="destructive" disabled={deleting}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              تأكيد الحذف
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

"use client";

import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Input,
  Label,
  Modal,
  Textarea,
} from "@/components/ui/primitives";
import { WalletIcon } from "@/components/wallet-badge";
import { formatEGP } from "@/lib/money";
import { cn, generateIdempotencyKey } from "@/lib/utils";

export interface SelectableWallet {
  _id: string;
  providerCode: string;
  providerNameAr: string;
  displayName: string;
  currentBalancePiastres: number;
  color: string;
  secondaryColor?: string;
  status: string;
}

export type SendReceiveMode = "send" | "receive";

function WalletDropdown({
  label,
  wallets,
  selectedId,
  onSelect,
  placeholder = "اختر المحفظة",
}: {
  label: string;
  wallets: SelectableWallet[];
  selectedId: string;
  onSelect: (id: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const available = wallets.filter((w) => w.status === "active");
  const selected = available.find((w) => w._id === selectedId);

  React.useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <Label>{label}</Label>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2.5 text-right transition-colors hover:border-blue-500/60 cursor-pointer",
          open && "ring-2 ring-blue-500/40 border-blue-500"
        )}
      >
        {selected ? (
          <div className="flex items-center gap-2 min-w-0">
            <WalletIcon
              providerCode={selected.providerCode}
              color={selected.color}
              secondaryColor={selected.secondaryColor}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{selected.displayName}</p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {selected.providerNameAr}
              </p>
            </div>
          </div>
        ) : (
          <span className="text-sm text-[var(--text-secondary)]">{placeholder}</span>
        )}
        <div className="flex items-center gap-1.5 shrink-0">
          {selected && (
            <span className="text-[11px] font-bold tabular-nums text-[var(--text-primary)] bg-[var(--bg-card)] border border-[var(--border-color)] px-2 py-1 rounded-lg">
              {formatEGP(selected.currentBalancePiastres)}
            </span>
          )}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-[var(--text-secondary)] transition-transform",
              open && "rotate-180"
            )}
          />
        </div>
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-1.5 shadow-xl">
          {available.length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--text-secondary)]">
              لا توجد محافظ متاحة — أضف محفظة أولاً
            </div>
          ) : (
            available.map((w) => {
              const isSelected = w._id === selectedId;
              return (
                <button
                  key={w._id}
                  type="button"
                  onClick={() => {
                    onSelect(w._id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right transition-colors cursor-pointer",
                    isSelected
                      ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                      : "hover:bg-[var(--bg-muted)]"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <WalletIcon
                      providerCode={w.providerCode}
                      color={w.color}
                      secondaryColor={w.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                        {w.displayName}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-[var(--text-secondary)] truncate">
                        {w.providerNameAr}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-bold tabular-nums text-[var(--text-primary)]">
                      {formatEGP(w.currentBalancePiastres)}
                    </span>
                    {isSelected && <Check className="h-4 w-4 text-blue-500" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export function TransactionModal({
  open,
  onClose,
  wallets,
  defaultType = "send",
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  wallets: SelectableWallet[];
  defaultType?: SendReceiveMode;
  onSuccess: () => void;
}) {
  const [mode, setMode] = React.useState<SendReceiveMode>(defaultType);
  const [walletId, setWalletId] = React.useState("");
  const [walletAmountEgp, setWalletAmountEgp] = React.useState("");
  const [cashAmountEgp, setCashAmountEgp] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [idempotencyKey, setIdempotencyKey] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setMode(defaultType);
      setIdempotencyKey(generateIdempotencyKey());
      setWalletAmountEgp("");
      setCashAmountEgp("");
      setCustomerPhone("");
      setNotes("");
      const firstActive = wallets.find((w) => w.status === "active");
      setWalletId(firstActive?._id ?? "");
    }
  }, [open, defaultType, wallets]);

  const walletAmt = Number(walletAmountEgp || 0);
  const cashAmt = Number(cashAmountEgp || 0);
  const hasBoth = walletAmountEgp !== "" && cashAmountEgp !== "" && walletAmt > 0 && cashAmt >= 0;
  const profit = hasBoth
    ? mode === "send"
      ? cashAmt - walletAmt
      : walletAmt - cashAmt
    : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!walletId) {
      toast.error("يرجى اختيار المحفظة أولاً");
      return;
    }
    if (!Number.isFinite(walletAmt) || walletAmt <= 0) {
      toast.error("يرجى إدخال مبلغ المحفظة بشكل صحيح");
      return;
    }
    if (!Number.isFinite(cashAmt) || cashAmt < 0 || cashAmountEgp === "") {
      toast.error("يرجى إدخال المبلغ النقدي بشكل صحيح");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: mode,
          walletId,
          amountEgp: walletAmt,
          cashAmountEgp: cashAmt,
          commissionEgp: Math.max(0, profit),
          commissionSource: "manual",
          customerPhone,
          notes,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "تعذر تسجيل العملية");
        return;
      }

      toast.success(
        data.deduplicated
          ? "تم تسجيل العملية مسبقاً (لم تُكرر)"
          : mode === "send"
          ? "تم تسجيل عملية الإرسال وتحديث الأرصدة والربح"
          : "تم تسجيل عملية الإستلام وتحديث الأرصدة والربح"
      );
      onSuccess();
      onClose();
    } catch {
      toast.error("حدث خطأ في الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  }

  const isSend = mode === "send";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isSend ? "عملية إرسال" : "عملية إستلام"}
      description={
        isSend
          ? "العميل يدفع لك نقدي وأنت تحوّل له من محفظتك"
          : "العميل يحوّل لك على محفظتك وأنت تسلمه نقدي"
      }
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Send / Receive Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--bg-muted)] p-1">
          <button
            type="button"
            onClick={() => setMode("send")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition-all cursor-pointer",
              isSend
                ? "bg-orange-500 text-white shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            <ArrowUpRight className="h-4 w-4" />
            إرسال
          </button>
          <button
            type="button"
            onClick={() => setMode("receive")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition-all cursor-pointer",
              !isSend
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
          >
            <ArrowDownLeft className="h-4 w-4" />
            إستلام
          </button>
        </div>

        {/* Wallet Dropdown */}
        <WalletDropdown
          label={isSend ? "المحفظة التي ستحوّل منها" : "المحفظة التي استلمت عليها"}
          wallets={wallets}
          selectedId={walletId}
          onSelect={setWalletId}
        />

        {/* Two Amounts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <Label htmlFor="wallet-amount">
              {isSend
                ? "المبلغ المحوّل من المحفظة (ج.م)"
                : "المبلغ الواصل على المحفظة (ج.م)"}
            </Label>
            <Input
              id="wallet-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="مثال: 1000"
              value={walletAmountEgp}
              onChange={(e) => setWalletAmountEgp(e.target.value)}
              className="tabular-nums font-bold text-base h-11"
              required
            />
          </div>

          <div>
            <Label htmlFor="cash-amount">
              {isSend
                ? "المبلغ المدفوع من العميل (ج.م)"
                : "المبلغ المسلّم للعميل نقدي (ج.م)"}
            </Label>
            <Input
              id="cash-amount"
              type="number"
              step="0.01"
              min="0"
              placeholder={isSend ? "مثال: 1015" : "مثال: 985"}
              value={cashAmountEgp}
              onChange={(e) => setCashAmountEgp(e.target.value)}
              className="tabular-nums font-bold text-base h-11"
              required
            />
          </div>
        </div>

        {/* Live Profit & Balance Preview */}
        {hasBoth && (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                صافي ربح العملية
              </span>
              <span
                className={cn(
                  "text-lg font-extrabold tabular-nums",
                  profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"
                )}
              >
                {profit >= 0 ? "+" : ""}
                {profit.toFixed(2)} ج.م
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-color)] pt-2 text-[11px] tabular-nums">
              <div>
                <p className="text-[var(--text-secondary)]">أثر المحفظة</p>
                <p className={cn("font-bold", isSend ? "text-red-500" : "text-emerald-500")}>
                  {isSend ? "-" : "+"}
                  {walletAmt.toFixed(2)} ج.م
                </p>
              </div>
              <div>
                <p className="text-[var(--text-secondary)]">أثر الكاش بالمحل</p>
                <p className={cn("font-bold", isSend ? "text-emerald-500" : "text-red-500")}>
                  {isSend ? "+" : "-"}
                  {cashAmt.toFixed(2)} ج.م
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Optional Phone & Notes */}
        <div>
          <Label htmlFor="tx-phone">رقم العميل (اختياري)</Label>
          <Input
            id="tx-phone"
            type="text"
            placeholder="01xxxxxxxxx"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            dir="ltr"
          />
        </div>

        <div>
          <Label htmlFor="tx-notes">ملاحظات (اختياري)</Label>
          <Textarea
            id="tx-notes"
            placeholder="أي تفاصيل إضافية..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
          <Button type="button" variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className={isSend ? "bg-orange-500 hover:bg-orange-600" : "bg-emerald-600 hover:bg-emerald-700"}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSend ? "تأكيد الإرسال" : "تأكيد الإستلام"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

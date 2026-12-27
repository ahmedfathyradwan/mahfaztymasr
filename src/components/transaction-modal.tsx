"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Loader2,
  RotateCcw,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { WalletIcon } from "@/components/wallet-badge";
import {
  SELECTABLE_TRANSACTION_TYPES,
  TRANSACTION_TYPE_DESCRIPTIONS,
  TRANSACTION_TYPE_LABELS,
  type TransactionType,
} from "@/lib/constants";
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

function WalletDropdown({
  label,
  wallets,
  selectedId,
  onSelect,
  excludeId,
  placeholder = "اختر المحفظة",
}: {
  label: string;
  wallets: SelectableWallet[];
  selectedId: string;
  onSelect: (id: string) => void;
  excludeId?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const available = wallets.filter((w) => w.status === "active" && w._id !== excludeId);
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
          "flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2.5 text-right transition-colors hover:border-blue-500/60 cursor-pointer",
          open && "ring-2 ring-blue-500/40 border-blue-500"
        )}
      >
        {selected ? (
          <div className="flex items-center gap-2.5 min-w-0">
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
        <div className="flex items-center gap-2 shrink-0">
          {selected && (
            <span className="text-xs font-bold tabular-nums text-[var(--text-primary)] bg-[var(--bg-card)] border border-[var(--border-color)] px-2 py-1 rounded-lg">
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
        <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-1.5 shadow-xl">
          {available.length === 0 ? (
            <div className="p-4 text-center text-xs text-[var(--text-secondary)]">
              لا توجد محافظ نشطة متاحة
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
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-right transition-colors cursor-pointer",
                    isSelected
                      ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                      : "hover:bg-[var(--bg-muted)]"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <WalletIcon
                      providerCode={w.providerCode}
                      color={w.color}
                      secondaryColor={w.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {w.displayName}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {w.providerNameAr}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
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
  defaultType = "cash_withdrawal",
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  wallets: SelectableWallet[];
  defaultType?: Exclude<TransactionType, "reversal">;
  onSuccess: () => void;
}) {
  const [type, setType] = React.useState<Exclude<TransactionType, "reversal">>(defaultType);
  const [walletId, setWalletId] = React.useState("");
  const [destinationWalletId, setDestinationWalletId] = React.useState("");
  const [amountEgp, setAmountEgp] = React.useState("");
  const [commissionEgp, setCommissionEgp] = React.useState("0");
  const [commissionSource, setCommissionSource] = React.useState<"auto" | "manual">("auto");
  const [autoCommissionInfo, setAutoCommissionInfo] = React.useState<{
    matchedRule: boolean;
    commissionEgp: number;
    transactionCostEgp: number;
  }>({ matchedRule: false, commissionEgp: 0, transactionCostEgp: 0 });
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [referenceNumber, setReferenceNumber] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [transactionDate, setTransactionDate] = React.useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [idempotencyKey, setIdempotencyKey] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [loadingCalc, setLoadingCalc] = React.useState(false);

  const selectedWallet = wallets.find((w) => w._id === walletId);

  React.useEffect(() => {
    if (open) {
      setType(defaultType);
      setIdempotencyKey(generateIdempotencyKey());
      setTransactionDate(new Date().toISOString().slice(0, 16));
      setCommissionSource("auto");
      setAmountEgp("");
      setCommissionEgp("0");
      setCustomerPhone("");
      setReferenceNumber("");
      setNotes("");
      setDestinationWalletId("");
      const firstActive = wallets.find((w) => w.status === "active");
      setWalletId(firstActive?._id ?? "");
    }
  }, [open, defaultType, wallets]);

  // Automatic commission calculation from server rules
  React.useEffect(() => {
    if (!open || !selectedWallet) return;
    const numericAmount = Number(amountEgp);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setAutoCommissionInfo({ matchedRule: false, commissionEgp: 0, transactionCostEgp: 0 });
      if (commissionSource === "auto") setCommissionEgp("0");
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setLoadingCalc(true);
        const res = await fetch(
          `/api/commission-rules/preview?providerCode=${encodeURIComponent(
            selectedWallet.providerCode
          )}&type=${encodeURIComponent(type)}&amountEgp=${numericAmount}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setAutoCommissionInfo({
          matchedRule: Boolean(data.matchedRule),
          commissionEgp: Number(data.commissionEgp ?? 0),
          transactionCostEgp: Number(data.transactionCostEgp ?? 0),
        });
        if (commissionSource === "auto") {
          setCommissionEgp(String(data.commissionEgp ?? 0));
        }
      } catch {
        // Ignore abort errors
      } finally {
        setLoadingCalc(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, selectedWallet, type, amountEgp, commissionSource]);

  function handleCommissionChange(val: string) {
    setCommissionEgp(val);
    setCommissionSource("manual");
  }

  function resetToAutoCommission() {
    setCommissionSource("auto");
    setCommissionEgp(String(autoCommissionInfo.commissionEgp));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!walletId) {
      toast.error("يرجى اختيار المحفظة أولاً");
      return;
    }
    const amt = Number(amountEgp);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("يرجى إدخال مبلغ صحيح أكبر من صفر");
      return;
    }
    if (type === "wallet_to_wallet" && !destinationWalletId) {
      toast.error("يرجى اختيار المحفظة المستقبلة");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          walletId,
          destinationWalletId: type === "wallet_to_wallet" ? destinationWalletId : undefined,
          amountEgp: amt,
          commissionEgp: Number(commissionEgp || 0),
          commissionSource,
          transactionCostEgp: autoCommissionInfo.transactionCostEgp,
          customerPhone,
          referenceNumber,
          notes,
          transactionDate,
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
          : "تم تسجيل العملية وتحديث الأرصدة بنجاح"
      );
      onSuccess();
      onClose();
    } catch {
      toast.error("حدث خطأ في الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تسجيل عملية مالية جديدة"
      description="اختر المحفظة ونوع العملية وسيتم حساب العمولة وتحديث الأرصدة تلقائياً"
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Transaction Type */}
        <div>
          <Label htmlFor="tx-type">نوع العملية</Label>
          <Select
            id="tx-type"
            value={type}
            onChange={(e) => {
              setType(e.target.value as Exclude<TransactionType, "reversal">);
              setCommissionSource("auto");
            }}
          >
            {SELECTABLE_TRANSACTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {TRANSACTION_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-blue-500" />
            <span>{TRANSACTION_TYPE_DESCRIPTIONS[type]}</span>
          </p>
        </div>

        {/* Source Wallet */}
        <WalletDropdown
          label={type === "wallet_to_wallet" ? "المحفظة المرسلة (المصدر)" : "المحفظة المستخدمة"}
          wallets={wallets}
          selectedId={walletId}
          onSelect={(id) => {
            setWalletId(id);
            if (id === destinationWalletId) setDestinationWalletId("");
          }}
        />

        {/* Destination Wallet (only for wallet_to_wallet) */}
        {type === "wallet_to_wallet" && (
          <WalletDropdown
            label="المحفظة المستقبلة (الهدف)"
            wallets={wallets}
            selectedId={destinationWalletId}
            onSelect={setDestinationWalletId}
            excludeId={walletId}
            placeholder="اختر المحفظة المستقبلة"
          />
        )}

        {/* Amount & Commission */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="tx-amount">مبلغ العملية (ج.م)</Label>
            <Input
              id="tx-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="مثال: 1000"
              value={amountEgp}
              onChange={(e) => setAmountEgp(e.target.value)}
              className="tabular-nums font-semibold"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label htmlFor="tx-commission" className="mb-0">
                العمولة (ج.م)
              </Label>
              <div className="flex items-center gap-1.5">
                {loadingCalc && (
                  <Loader2 className="h-3 w-3 animate-spin text-[var(--text-secondary)]" />
                )}
                {commissionSource === "auto" && autoCommissionInfo.matchedRule ? (
                  <Badge variant="success">
                    <Sparkles className="h-3 w-3" />
                    تلقائي
                  </Badge>
                ) : commissionSource === "manual" ? (
                  <Badge variant="warning">
                    <UserCheck className="h-3 w-3" />
                    يدوي
                  </Badge>
                ) : (
                  <Badge variant="muted">إدخال يدوي</Badge>
                )}
              </div>
            </div>
            <div className="flex gap-1.5">
              <Input
                id="tx-commission"
                type="number"
                step="0.01"
                min="0"
                value={commissionEgp}
                onChange={(e) => handleCommissionChange(e.target.value)}
                className="tabular-nums font-semibold"
              />
              {commissionSource === "manual" && autoCommissionInfo.matchedRule && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={resetToAutoCommission}
                  title="العودة إلى العمولة التلقائية"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Optional Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <Label htmlFor="tx-ref">الرقم المرجعي (اختياري)</Label>
            <Input
              id="tx-ref"
              type="text"
              placeholder="رقم مرجع العملية"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              dir="ltr"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="tx-date">تاريخ ووقت العملية</Label>
          <Input
            id="tx-date"
            type="datetime-local"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            dir="ltr"
          />
        </div>

        <div>
          <Label htmlFor="tx-notes">ملاحظات (اختياري)</Label>
          <Textarea
            id="tx-notes"
            placeholder="أي تفاصيل إضافية عن العملية..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </div>

        {/* Financial Preview */}
        {Number(amountEgp) > 0 && (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] p-3.5 text-xs space-y-1.5">
            <p className="font-bold text-[var(--text-primary)]">ملخص الأثر المالي:</p>
            <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
              <div>
                <p className="text-[var(--text-secondary)]">المبلغ</p>
                <p className="font-bold">{Number(amountEgp).toFixed(2)} ج.م</p>
              </div>
              <div>
                <p className="text-[var(--text-secondary)]">العمولة المحصّلة</p>
                <p className="font-bold text-emerald-600 dark:text-emerald-400">
                  {Number(commissionEgp || 0).toFixed(2)} ج.م
                </p>
              </div>
              <div>
                <p className="text-[var(--text-secondary)]">صافي الربح</p>
                <p className="font-bold text-blue-600 dark:text-blue-400">
                  {(
                    Number(commissionEgp || 0) - autoCommissionInfo.transactionCostEgp
                  ).toFixed(2)}{" "}
                  ج.م
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
          <Button type="button" variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            حفظ العملية المالية
          </Button>
        </div>
      </form>
    </Modal>
  );
}

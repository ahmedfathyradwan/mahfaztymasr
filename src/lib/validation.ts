import { z } from "zod";
import {
  EXPENSE_CATEGORY_LABELS,
  SELECTABLE_TRANSACTION_TYPES,
  type ExpenseCategory,
} from "@/lib/constants";

const expenseCategories = Object.keys(EXPENSE_CATEGORY_LABELS) as [
  ExpenseCategory,
  ...ExpenseCategory[],
];

export const loginSchema = z.object({
  username: z.string().trim().min(2, "اسم المستخدم مطلوب").max(64),
  password: z.string().min(4, "كلمة المرور مطلوبة").max(128),
});

export const createShopSchema = z.object({
  name: z.string().trim().min(2, "اسم المحل مطلوب").max(120),
  ownerName: z.string().trim().min(2, "اسم صاحب المحل مطلوب").max(120),
  username: z
    .string()
    .trim()
    .min(3, "اسم المستخدم يجب أن يكون 3 أحرف على الأقل")
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, "اسم المستخدم يقبل أحرف إنجليزية وأرقام فقط"),
  password: z.string().min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل").max(128),
  phone: z.string().trim().max(32).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  openingCashEgp: z.coerce.number().min(0, "الرصيد الافتتاحي لا يمكن أن يكون سالباً").default(0),
  planName: z.string().trim().min(1).max(80).default("الباقة القياسية"),
  priceEgp: z.coerce.number().min(0).default(0),
  subscriptionDays: z.coerce.number().int().min(1).max(3650).default(30),
  maxWallets: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateShopSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  ownerName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(240).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  lowBalanceThresholdEgp: z.coerce.number().min(0).optional(),
  planName: z.string().trim().min(1).max(80).optional(),
  priceEgp: z.coerce.number().min(0).optional(),
  endDate: z.string().optional(),
  subscriptionStatus: z.enum(["active", "expired", "cancelled"]).optional(),
  maxWallets: z.coerce.number().int().min(1).max(100).optional(),
  newPassword: z.string().min(6).max(128).optional(),
});

export const createWalletSchema = z.object({
  providerCode: z.string().trim().min(2, "اختر مزود المحفظة").max(64),
  displayName: z.string().trim().min(2, "اسم المحفظة مطلوب").max(100),
  phoneNumber: z.string().trim().max(32).optional().default(""),
  openingBalanceEgp: z.coerce.number().min(0, "الرصيد الافتتاحي لا يمكن أن يكون سالباً"),
  monthlyLimitEgp: z.coerce.number().min(0, "الحد الشهري غير صالح"),
  withdrawLimitEgp: z.coerce.number().min(0).optional().default(0),
  depositLimitEgp: z.coerce.number().min(0).optional().default(0),
  transferLimitEgp: z.coerce.number().min(0).optional().default(0),
  lowBalanceThresholdEgp: z.coerce.number().min(0).optional().default(1000),
  limitCountTypes: z
    .array(z.enum(SELECTABLE_TRANSACTION_TYPES))
    .optional(),
});

export const updateWalletSchema = z.object({
  displayName: z.string().trim().min(2).max(100).optional(),
  phoneNumber: z.string().trim().max(32).optional(),
  currentBalanceEgp: z.coerce.number().min(0, "رصيد المحفظة لا يمكن أن يكون سالباً").optional(),
  shopPassword: z.string().optional(),
  monthlyLimitEgp: z.coerce.number().min(0).optional(),
  withdrawLimitEgp: z.coerce.number().min(0).optional(),
  depositLimitEgp: z.coerce.number().min(0).optional(),
  transferLimitEgp: z.coerce.number().min(0).optional(),
  lowBalanceThresholdEgp: z.coerce.number().min(0).optional(),
  limitCountTypes: z.array(z.enum(SELECTABLE_TRANSACTION_TYPES)).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const createProviderSchema = z.object({
  nameAr: z.string().trim().min(2, "الاسم العربي مطلوب").max(80),
  nameEn: z.string().trim().max(80).optional().default(""),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "لون غير صالح").default("#3B82F6"),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  defaultMonthlyLimitEgp: z.coerce.number().min(0).default(200000),
});

export const createTransactionSchema = z.object({
  type: z.enum(SELECTABLE_TRANSACTION_TYPES),
  walletId: z.string().min(12, "يجب اختيار المحفظة"),
  destinationWalletId: z.string().optional(),
  amountEgp: z.coerce.number().positive("مبلغ العملية يجب أن يكون أكبر من صفر"),
  cashAmountEgp: z.coerce.number().min(0, "المبلغ النقدي لا يمكن أن يكون سالباً").optional(),
  commissionEgp: z.coerce.number().min(0, "العمولة لا يمكن أن تكون سالبة").optional(),
  commissionSource: z.enum(["auto", "manual"]).default("manual"),
  transactionCostEgp: z.coerce.number().min(0).optional(),
  customerPhone: z.string().trim().max(32).optional().default(""),
  referenceNumber: z.string().trim().max(64).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  transactionDate: z.string().optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const reverseTransactionSchema = z.object({
  reason: z.string().trim().min(3, "سبب العكس/التصحيح مطلوب").max(300),
});

export const editTransactionSchema = z.object({
  amountEgp: z.coerce.number().positive("مبلغ العملية يجب أن يكون أكبر من صفر"),
  cashAmountEgp: z.coerce.number().min(0, "المبلغ النقدي لا يمكن أن يكون سالباً"),
  shopPassword: z.string().min(1, "يرجى إدخال كلمة مرور المحل"),
});

export const deleteTransactionSchema = z.object({
  shopPassword: z.string().min(1, "يرجى إدخال كلمة مرور المحل"),
});

export const cashAdjustmentSchema = z.object({
  setBalanceEgp: z.coerce.number().min(0, "الرصيد لا يمكن أن يكون سالباً").optional(),
  shopPassword: z.string().optional(),
  direction: z.enum(["in", "out"]).optional(),
  amountEgp: z.coerce.number().positive("المبلغ يجب أن يكون أكبر من صفر").optional(),
  notes: z.string().trim().max(400).optional(),
  entryDate: z.string().optional(),
});

export const dailyClosingSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  actualCashEgp: z.coerce.number().min(0, "الرصيد الفعلي لا يمكن أن يكون سالباً"),
  notes: z.string().trim().max(500).optional().default(""),
});

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2, "عنوان المصروف مطلوب").max(150),
  category: z.enum(expenseCategories),
  amountEgp: z.coerce.number().positive("المبلغ يجب أن يكون أكبر من صفر"),
  expenseDate: z.string().optional(),
  notes: z.string().trim().max(400).optional().default(""),
  deductFromCash: z.boolean().optional().default(true),
});

export const commissionRuleSchema = z.object({
  providerCode: z.string().trim().min(1).max(64).default("*"),
  transactionType: z.enum(SELECTABLE_TRANSACTION_TYPES),
  mode: z.enum(["fixed", "percentage", "tiered"]),
  fixedEgp: z.coerce.number().min(0).default(0),
  percentage: z.coerce.number().min(0).max(100).default(0),
  minEgp: z.coerce.number().min(0).default(0),
  maxEgp: z.coerce.number().min(0).optional(),
  transactionCostEgp: z.coerce.number().min(0).default(0),
  tiers: z
    .array(
      z.object({
        minEgp: z.coerce.number().min(0),
        maxEgp: z.coerce.number().min(0),
        fixedEgp: z.coerce.number().min(0).default(0),
        percentage: z.coerce.number().min(0).max(100).default(0),
      })
    )
    .optional()
    .default([]),
  isActive: z.boolean().optional().default(true),
  notes: z.string().trim().max(300).optional().default(""),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(4, "كلمة المرور الحالية مطلوبة"),
  newPassword: z.string().min(6, "كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل").max(128),
});

export const updateShopSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(240).optional(),
  lowBalanceThresholdEgp: z.coerce.number().min(0).optional(),
});

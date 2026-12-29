export const APP_NAME = "mahfaztymasr";
export const APP_NAME_AR = "محفظتي مصر";

export const SESSION_COOKIE_NAME = "mahfazty_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type UserRole = "super_admin" | "shop_owner" | "employee";

export type TransactionType =
  | "send"
  | "receive"
  | "cash_withdrawal"
  | "cash_deposit"
  | "wallet_transfer"
  | "wallet_to_wallet"
  | "mobile_recharge"
  | "bill_payment"
  | "other_service"
  | "reversal";

export type ExpenseCategory =
  | "rent"
  | "electricity"
  | "internet"
  | "salaries"
  | "supplies"
  | "maintenance"
  | "other";

export interface BuiltInProvider {
  code: string;
  nameAr: string;
  nameEn: string;
  color: string;
  secondaryColor: string;
  defaultMonthlyLimitPiastres: number;
}

export const BUILT_IN_PROVIDERS: BuiltInProvider[] = [
  {
    code: "vodafone_cash",
    nameAr: "فودافون كاش",
    nameEn: "Vodafone Cash",
    color: "#E60000",
    secondaryColor: "#B30000",
    defaultMonthlyLimitPiastres: 200_000 * 100, // 200,000 EGP
  },
  {
    code: "orange_cash",
    nameAr: "أورنج كاش",
    nameEn: "Orange Cash",
    color: "#FF7900",
    secondaryColor: "#D96600",
    defaultMonthlyLimitPiastres: 200_000 * 100,
  },
  {
    code: "etisalat_cash",
    nameAr: "اتصالات كاش",
    nameEn: "Etisalat Cash",
    color: "#00A650",
    secondaryColor: "#00823E",
    defaultMonthlyLimitPiastres: 200_000 * 100,
  },
  {
    code: "we_pay",
    nameAr: "وي باي",
    nameEn: "WE Pay",
    color: "#7C3AED",
    secondaryColor: "#5B21B6",
    defaultMonthlyLimitPiastres: 200_000 * 100,
  },
  {
    code: "instapay",
    nameAr: "إنستاباي",
    nameEn: "InstaPay",
    color: "#6C2BD9",
    secondaryColor: "#FF7900",
    defaultMonthlyLimitPiastres: 400_000 * 100,
  },
];

export const PROVIDER_COLOR_MAP: Record<
  string,
  { color: string; secondaryColor: string; nameAr: string; nameEn: string }
> = BUILT_IN_PROVIDERS.reduce(
  (acc, p) => {
    acc[p.code] = {
      color: p.color,
      secondaryColor: p.secondaryColor,
      nameAr: p.nameAr,
      nameEn: p.nameEn,
    };
    return acc;
  },
  {} as Record<string, { color: string; secondaryColor: string; nameAr: string; nameEn: string }>
);

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  send: "إرسال",
  receive: "إستلام",
  cash_withdrawal: "سحب نقدي",
  cash_deposit: "إيداع نقدي",
  wallet_transfer: "تحويل محفظة",
  wallet_to_wallet: "تحويل بين المحافظ",
  mobile_recharge: "شحن رصيد",
  bill_payment: "دفع فواتير",
  other_service: "خدمات أخرى",
  reversal: "عملية عكسية (تصحيح)",
};

export const SELECTABLE_TRANSACTION_TYPES: Exclude<TransactionType, "reversal">[] = [
  "send",
  "receive",
];

export const TRANSACTION_TYPE_DESCRIPTIONS: Record<
  Exclude<TransactionType, "reversal">,
  string
> = {
  send: "يُخصم المبلغ المحوّل من المحفظة، ويُضاف المبلغ المدفوع من العميل إلى الكاش",
  receive: "يُضاف المبلغ الواصل إلى المحفظة، ويُخصم المبلغ المسلم للعميل من الكاش",
  cash_withdrawal: "ينقص رصيد المحفظة بمبلغ العملية، ويزيد الكاش بالمبلغ + العمولة",
  cash_deposit: "يزيد رصيد المحفظة بمبلغ العملية، وينقص الكاش بالمبلغ",
  wallet_transfer: "ينقص رصيد المحفظة بمبلغ العملية، ويزيد الكاش بالمبلغ + العمولة",
  wallet_to_wallet: "ينقص رصيد المحفظة المرسلة ويزيد رصيد المحفظة المستقبلة دون تغيير الكاش",
  mobile_recharge: "ينقص رصيد المحفظة بمبلغ الشحن، ويزيد الكاش بالمبلغ + العمولة",
  bill_payment: "ينقص رصيد المحفظة بقيمة الفاتورة، ويزيد الكاش بالقيمة + العمولة",
  other_service: "ينقص رصيد المحفظة بمبلغ الخدمة، ويزيد الكاش بالمبلغ + العمولة",
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  rent: "إيجار",
  electricity: "كهرباء ومرافق",
  internet: "إنترنت واتصالات",
  salaries: "رواتب",
  supplies: "مستلزمات المحل",
  maintenance: "صيانة",
  other: "أخرى",
};

export const DEFAULT_LIMIT_COUNT_TYPES: TransactionType[] = [
  "send",
  "receive",
  "cash_withdrawal",
  "cash_deposit",
  "wallet_transfer",
  "wallet_to_wallet",
  "mobile_recharge",
  "bill_payment",
];

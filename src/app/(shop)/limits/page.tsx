"use client";

import * as React from "react";
import { Gauge } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import { WalletIcon } from "@/components/wallet-badge";

const WALLET_LIMITS = [
  {
    code: "vodafone_cash",
    name: "فودافون كاش",
    color: "#E60000",
    maxBalance: "100,000",
    daily: "60,000",
    monthly: "200,000",
  },
  {
    code: "orange_cash",
    name: "أورنج كاش",
    color: "#FF7900",
    maxBalance: "200,000",
    daily: "60,000",
    monthly: "200,000",
  },
  {
    code: "etisalat_cash",
    name: "اتصالات كاش",
    color: "#00A650",
    maxBalance: "غير مؤكد",
    daily: "غير مؤكد",
    monthly: "غير مؤكد",
  },
  {
    code: "we_pay",
    name: "WE Pay",
    color: "#7C3AED",
    maxBalance: "200,000",
    daily: "60,000",
    monthly: "200,000",
  },
];

const INSTAPAY_LIMITS = [
  { label: "أقصى تحويل للعملية الواحدة", value: "70,000 جنيه" },
  { label: "أقصى تحويل يومي", value: "120,000 جنيه" },
  { label: "أقصى تحويل شهري", value: "400,000 جنيه" },
];

export default function LimitsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
          <Gauge className="h-6 w-6 text-blue-500" />
          حدود المحافظ اليومية والشهرية
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
          دليل الحدود المعتمدة لأقصى رصيد وحد التحويل اليومي والشهري لكل محفظة
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="overflow-hidden lg:col-span-8">
          <div className="border-b border-[var(--border-color)] px-5 py-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">حدود محافظ الهواتف الإلكترونية</h2>
            <Badge variant="muted">بالجنيه المصري</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                  <th className="py-3 px-4 text-right font-semibold">المحفظة</th>
                  <th className="py-3 px-4 text-right font-semibold">أقصى رصيد</th>
                  <th className="py-3 px-4 text-right font-semibold">يومياً</th>
                  <th className="py-3 px-4 text-right font-semibold">شهرياً</th>
                </tr>
              </thead>
              <tbody>
                {WALLET_LIMITS.map((row) => (
                  <tr
                    key={row.code}
                    className="border-b border-[var(--border-color)] last:border-0 text-xs sm:text-sm"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <WalletIcon providerCode={row.code} color={row.color} size="sm" />
                        <span className="font-bold">{row.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold tabular-nums">
                      {row.maxBalance}
                    </td>
                    <td className="py-3.5 px-4 font-semibold tabular-nums">
                      {row.daily}
                    </td>
                    <td className="py-3.5 px-4 font-bold tabular-nums text-blue-500">
                      {row.monthly}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden lg:col-span-4">
          <div className="border-b border-[var(--border-color)] px-5 py-4 flex items-center gap-2.5">
            <WalletIcon
              providerCode="instapay"
              color="#6C2BD9"
              secondaryColor="#FF7900"
              size="sm"
            />
            <h2 className="text-base font-bold">إنستاباي (InstaPay)</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]">
                  <th className="py-3 px-4 text-right font-semibold">نوع الحد</th>
                  <th className="py-3 px-4 text-right font-semibold">القيمة</th>
                </tr>
              </thead>
              <tbody>
                {INSTAPAY_LIMITS.map((item) => (
                  <tr
                    key={item.label}
                    className="border-b border-[var(--border-color)] last:border-0 text-xs sm:text-sm"
                  >
                    <td className="py-3.5 px-4 font-semibold">{item.label}</td>
                    <td className="py-3.5 px-4 font-bold tabular-nums text-violet-500">
                      {item.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

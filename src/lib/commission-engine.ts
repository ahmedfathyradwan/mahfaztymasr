import type { TransactionType } from "@/lib/constants";
import { applyBasisPoints } from "@/lib/money";

export interface CommissionTierInput {
  minPiastres: number;
  maxPiastres: number;
  fixedPiastres: number;
  percentageBps: number;
}

export interface CommissionRuleInput {
  providerCode: string;
  transactionType: Exclude<TransactionType, "reversal">;
  mode: "fixed" | "percentage" | "tiered";
  fixedPiastres: number;
  percentageBps: number;
  minPiastres?: number;
  maxPiastres?: number | null;
  transactionCostPiastres?: number;
  tiers?: CommissionTierInput[];
  isActive: boolean;
}

export interface CommissionCalculationResult {
  matchedRule: boolean;
  commissionPiastres: number;
  transactionCostPiastres: number;
  providerCode: string | null;
  mode: "fixed" | "percentage" | "tiered" | null;
}

/**
 * Pure commission calculation engine.
 * Priority: exact providerCode + transactionType > wildcard "*" + transactionType.
 * Uses integer piastres and basis points (100 bps = 1%).
 */
export function calculateCommissionFromRules(
  rules: CommissionRuleInput[],
  providerCode: string,
  transactionType: Exclude<TransactionType, "reversal">,
  amountPiastres: number
): CommissionCalculationResult {
  if (amountPiastres <= 0) {
    return {
      matchedRule: false,
      commissionPiastres: 0,
      transactionCostPiastres: 0,
      providerCode: null,
      mode: null,
    };
  }

  const normalizedProvider = providerCode.toLowerCase();
  const activeRules = rules.filter(
    (r) => r.isActive && r.transactionType === transactionType
  );

  const rule =
    activeRules.find((r) => r.providerCode.toLowerCase() === normalizedProvider) ??
    activeRules.find((r) => r.providerCode === "*");

  if (!rule) {
    return {
      matchedRule: false,
      commissionPiastres: 0,
      transactionCostPiastres: 0,
      providerCode: null,
      mode: null,
    };
  }

  let commission = 0;

  if (rule.mode === "fixed") {
    commission = Math.round(rule.fixedPiastres);
  } else if (rule.mode === "percentage") {
    commission = applyBasisPoints(amountPiastres, rule.percentageBps);
  } else if (rule.mode === "tiered") {
    const tier = (rule.tiers ?? []).find(
      (t) => amountPiastres >= t.minPiastres && amountPiastres <= t.maxPiastres
    );
    if (tier) {
      commission =
        Math.round(tier.fixedPiastres ?? 0) +
        applyBasisPoints(amountPiastres, tier.percentageBps ?? 0);
    } else {
      commission = Math.round(rule.fixedPiastres ?? 0);
    }
  }

  if (typeof rule.minPiastres === "number" && rule.minPiastres > 0) {
    commission = Math.max(commission, Math.round(rule.minPiastres));
  }
  if (typeof rule.maxPiastres === "number" && rule.maxPiastres > 0) {
    commission = Math.min(commission, Math.round(rule.maxPiastres));
  }

  return {
    matchedRule: true,
    commissionPiastres: Math.max(0, commission),
    transactionCostPiastres: Math.max(0, Math.round(rule.transactionCostPiastres ?? 0)),
    providerCode: rule.providerCode,
    mode: rule.mode,
  };
}

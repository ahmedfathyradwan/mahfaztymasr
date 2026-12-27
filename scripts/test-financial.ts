import assert from "node:assert/strict";
import { toPiastres, fromPiastres, applyBasisPoints, formatEGP } from "../src/lib/money";
import {
  computeTransactionImpact,
  computeReversalImpact,
  getLimitBucket,
} from "../src/lib/financial-engine";
import {
  calculateCommissionFromRules,
  type CommissionRuleInput,
} from "../src/lib/commission-engine";

console.log("Running mahfaztymasr financial engine tests...\n");

// 1. Money helpers (no floating point drift)
assert.equal(toPiastres("100.10"), 10010);
assert.equal(toPiastres("19.99"), 1999);
assert.equal(toPiastres(0.1 + 0.2), 30);
assert.equal(fromPiastres(12345), 123.45);
assert.equal(applyBasisPoints(100000, 100), 1000); // 1% of 1000 EGP = 10 EGP
assert.equal(applyBasisPoints(100000, 50), 500); // 0.5% of 1000 EGP = 5 EGP
assert.equal(formatEGP(1000000), "10,000.00 ج.م");
console.log("PASS: Integer piastres money math");

// 2. Cash Withdrawal: wallet -amount, cash +(amount + commission), profit = commission - cost
const wd = computeTransactionImpact({
  type: "cash_withdrawal",
  amountPiastres: toPiastres(1000),
  commissionPiastres: toPiastres(15),
  transactionCostPiastres: toPiastres(2),
});
assert.equal(wd.walletDeltaPiastres, -100000);
assert.equal(wd.cashDeltaPiastres, 101500);
assert.equal(wd.destinationWalletDeltaPiastres, 0);
assert.equal(wd.netProfitPiastres, 1300);
console.log("PASS: Cash withdrawal financial impact");

// 3. Cash Deposit: wallet +amount, cash -amount, profit = commission - cost
const dep = computeTransactionImpact({
  type: "cash_deposit",
  amountPiastres: toPiastres(500),
  commissionPiastres: toPiastres(10),
  transactionCostPiastres: 0,
});
assert.equal(dep.walletDeltaPiastres, 50000);
assert.equal(dep.cashDeltaPiastres, -50000);
assert.equal(dep.netProfitPiastres, 1000);
console.log("PASS: Cash deposit financial impact");

// 4. Transfer between wallets: source -amount, dest +amount, cash 0
const w2w = computeTransactionImpact({
  type: "wallet_to_wallet",
  amountPiastres: toPiastres(2000),
  commissionPiastres: toPiastres(5),
  transactionCostPiastres: 0,
});
assert.equal(w2w.walletDeltaPiastres, -200000);
assert.equal(w2w.destinationWalletDeltaPiastres, 200000);
assert.equal(w2w.cashDeltaPiastres, 0);
assert.equal(w2w.netProfitPiastres, 500);
console.log("PASS: Wallet-to-wallet transfer impact");

// 5. Reversal exact mirror
const rev = computeReversalImpact({
  walletDeltaPiastres: wd.walletDeltaPiastres,
  destinationWalletDeltaPiastres: wd.destinationWalletDeltaPiastres,
  cashDeltaPiastres: wd.cashDeltaPiastres,
  commissionPiastres: 1500,
  transactionCostPiastres: 200,
  netProfitPiastres: wd.netProfitPiastres,
});
assert.equal(rev.walletDeltaPiastres + wd.walletDeltaPiastres, 0);
assert.equal(rev.cashDeltaPiastres + wd.cashDeltaPiastres, 0);
assert.equal(rev.netProfitPiastres + wd.netProfitPiastres, 0);
console.log("PASS: Reversal zeroes out original transaction impact");

// 6. Commission rules priority & modes
const rules: CommissionRuleInput[] = [
  {
    providerCode: "*",
    transactionType: "cash_withdrawal",
    mode: "percentage",
    fixedPiastres: 0,
    percentageBps: 100, // 1%
    minPiastres: 500, // 5 EGP
    maxPiastres: 5000, // 50 EGP
    transactionCostPiastres: 0,
    isActive: true,
  },
  {
    providerCode: "vodafone_cash",
    transactionType: "cash_withdrawal",
    mode: "tiered",
    fixedPiastres: 0,
    percentageBps: 0,
    transactionCostPiastres: 100,
    isActive: true,
    tiers: [
      { minPiastres: 0, maxPiastres: 50000, fixedPiastres: 500, percentageBps: 0 },
      { minPiastres: 50001, maxPiastres: 200000, fixedPiastres: 1500, percentageBps: 0 },
    ],
  },
];

// Provider-specific rule beats wildcard
const vfCalc = calculateCommissionFromRules(rules, "vodafone_cash", "cash_withdrawal", 100000);
assert.equal(vfCalc.matchedRule, true);
assert.equal(vfCalc.commissionPiastres, 1500);
assert.equal(vfCalc.transactionCostPiastres, 100);
assert.equal(vfCalc.providerCode, "vodafone_cash");

// Wildcard rule with min cap
const orSmall = calculateCommissionFromRules(rules, "orange_cash", "cash_withdrawal", 10000);
assert.equal(orSmall.commissionPiastres, 500); // 1% of 100 = 1 EGP, capped up to 5 EGP min

// Wildcard rule with max cap
const orHuge = calculateCommissionFromRules(rules, "orange_cash", "cash_withdrawal", 1000000);
assert.equal(orHuge.commissionPiastres, 5000); // 1% of 10,000 = 100 EGP, capped down to 50 EGP max

// Unmatched rule
const unmatched = calculateCommissionFromRules(rules, "instapay", "bill_payment", 10000);
assert.equal(unmatched.matchedRule, false);
assert.equal(unmatched.commissionPiastres, 0);
console.log("PASS: Commission rule engine (fixed, percentage, tiered, min/max, priority)");

// 7. Limit buckets
assert.equal(getLimitBucket("cash_withdrawal"), "withdraw");
assert.equal(getLimitBucket("cash_deposit"), "deposit");
assert.equal(getLimitBucket("wallet_transfer"), "transfer");
assert.equal(getLimitBucket("wallet_to_wallet"), "transfer");
assert.equal(getLimitBucket("bill_payment"), "other");
assert.equal(getLimitBucket("send"), "withdraw");
assert.equal(getLimitBucket("receive"), "deposit");
console.log("PASS: Monthly limit bucket routing");

// 8. Send / Receive direct subtraction workflow
const sendImpact = computeTransactionImpact({
  type: "send",
  amountPiastres: toPiastres(1000), // sent from wallet
  cashAmountPiastres: toPiastres(1015), // customer paid cash
  commissionPiastres: 0,
  transactionCostPiastres: 0,
});
assert.equal(sendImpact.walletDeltaPiastres, -100000);
assert.equal(sendImpact.cashDeltaPiastres, 101500);
assert.equal(sendImpact.netProfitPiastres, 1500);

const receiveImpact = computeTransactionImpact({
  type: "receive",
  amountPiastres: toPiastres(1000), // received on wallet
  cashAmountPiastres: toPiastres(985), // paid cash to customer
  commissionPiastres: 0,
  transactionCostPiastres: 0,
});
assert.equal(receiveImpact.walletDeltaPiastres, 100000);
assert.equal(receiveImpact.cashDeltaPiastres, -98500);
assert.equal(receiveImpact.netProfitPiastres, 1500);
console.log("PASS: Send/Receive direct profit subtraction");

console.log("\nAll financial engine tests passed successfully!");

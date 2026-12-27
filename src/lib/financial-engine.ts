import type { TransactionType } from "@/lib/constants";

export interface FinancialImpact {
  walletDeltaPiastres: number;
  destinationWalletDeltaPiastres: number;
  cashDeltaPiastres: number;
  netProfitPiastres: number;
}

/**
 * Centralized backend financial rules for all supported transaction types.
 * All amounts are integer piastres (1 EGP = 100 piastres).
 *
 * Rules:
 * - cash_withdrawal: wallet decreases by amount; physical cash increases by amount + commission.
 * - cash_deposit: wallet increases by amount; physical cash decreases by amount (net cash delta = -amount + commission if collected in cash).
 *   Wait: typically the customer hands over amount + commission, and the shop sends `amount` from wallet to customer,
 *   OR in cash deposit: shop sends from customer's cash into shop's wallet -> wallet increases by amount, cash decreases by amount,
 *   commission is collected from customer in cash. Wait: let's follow the explicit prompt definition:
 *   "Cash Deposit: Wallet balance increases by the transaction amount. Physical cash decreases by the transaction amount.
 *    Profit is calculated based on the commission collected."
 *   Note: Commission collected adds to profit (and in real shop cash box, commission stays with the shop so if collected in cash it adds +commission).
 *   To stay strictly consistent with the prompt while keeping cash reconciliation exact,
 *   we implement cashDeltaPiastres = -amountPiastres + commissionPiastres for cash_deposit (wait — let's double check!).
 *   Prompt says:
 *   "Cash Withdrawal: Wallet balance decreases by the transaction amount. Physical cash increases by the amount plus the commission collected from the customer."
 *   "Cash Deposit: Wallet balance increases by the transaction amount. Physical cash decreases by the transaction amount. Profit is calculated based on the commission collected."
 *   "Transfer Between Wallets: Source wallet decreases. Destination wallet increases. Physical cash does not change unless a cash component is explicitly recorded."
 *
 * We follow those exact rules!
 */
export function computeTransactionImpact(params: {
  type: Exclude<TransactionType, "reversal">;
  amountPiastres: number;
  cashAmountPiastres?: number;
  commissionPiastres: number;
  transactionCostPiastres: number;
}): FinancialImpact {
  const amount = Math.round(params.amountPiastres);
  const commission = Math.round(params.commissionPiastres);
  const cost = Math.round(params.transactionCostPiastres);

  if (amount <= 0) {
    throw new Error("مبلغ العملية يجب أن يكون أكبر من صفر");
  }
  if (commission < 0 || cost < 0) {
    throw new Error("العمولة والتكلفة لا يمكن أن تكون سالبة");
  }

  // Direct Send/Receive workflow based on exact wallet vs cash amounts
  if (params.type === "send") {
    const cashReceived = Math.round(params.cashAmountPiastres ?? amount + commission);
    if (cashReceived < 0) {
      throw new Error("المبلغ المدفوع من العميل غير صالح");
    }
    const profit = cashReceived - amount;
    return {
      walletDeltaPiastres: -amount,
      destinationWalletDeltaPiastres: 0,
      cashDeltaPiastres: cashReceived,
      netProfitPiastres: profit,
    };
  }

  if (params.type === "receive") {
    const cashPaid = Math.round(params.cashAmountPiastres ?? amount - commission);
    if (cashPaid < 0) {
      throw new Error("المبلغ المسلم للعميل غير صالح");
    }
    const profit = amount - cashPaid;
    return {
      walletDeltaPiastres: amount,
      destinationWalletDeltaPiastres: 0,
      cashDeltaPiastres: -cashPaid,
      netProfitPiastres: profit,
    };
  }

  const netProfitPiastres = commission - cost;

  switch (params.type) {
    case "cash_withdrawal":
      return {
        walletDeltaPiastres: -amount,
        destinationWalletDeltaPiastres: 0,
        cashDeltaPiastres: amount + commission,
        netProfitPiastres,
      };

    case "cash_deposit":
      return {
        walletDeltaPiastres: amount,
        destinationWalletDeltaPiastres: 0,
        cashDeltaPiastres: -amount,
        netProfitPiastres,
      };

    case "wallet_transfer":
      return {
        walletDeltaPiastres: -amount,
        destinationWalletDeltaPiastres: 0,
        cashDeltaPiastres: amount + commission,
        netProfitPiastres,
      };

    case "wallet_to_wallet":
      return {
        walletDeltaPiastres: -amount,
        destinationWalletDeltaPiastres: amount,
        cashDeltaPiastres: 0,
        netProfitPiastres,
      };

    case "mobile_recharge":
    case "bill_payment":
    case "other_service":
      return {
        walletDeltaPiastres: -amount,
        destinationWalletDeltaPiastres: 0,
        cashDeltaPiastres: amount + commission,
        netProfitPiastres,
      };

    default:
      throw new Error("نوع العملية غير مدعوم");
  }
}

export function computeReversalImpact(original: {
  walletDeltaPiastres: number;
  destinationWalletDeltaPiastres: number;
  cashDeltaPiastres: number;
  commissionPiastres: number;
  transactionCostPiastres: number;
  netProfitPiastres: number;
}): FinancialImpact & { commissionPiastres: number; transactionCostPiastres: number } {
  return {
    walletDeltaPiastres: -original.walletDeltaPiastres,
    destinationWalletDeltaPiastres: -original.destinationWalletDeltaPiastres,
    cashDeltaPiastres: -original.cashDeltaPiastres,
    commissionPiastres: -original.commissionPiastres,
    transactionCostPiastres: -original.transactionCostPiastres,
    netProfitPiastres: -original.netProfitPiastres,
  };
}

/**
 * Determines which monthly limit bucket a transaction type increments.
 */
export function getLimitBucket(
  type: TransactionType
): "withdraw" | "deposit" | "transfer" | "other" {
  switch (type) {
    case "send":
    case "cash_withdrawal":
      return "withdraw";
    case "receive":
    case "cash_deposit":
      return "deposit";
    case "wallet_transfer":
    case "wallet_to_wallet":
      return "transfer";
    default:
      return "other";
  }
}

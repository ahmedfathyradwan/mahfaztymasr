import mongoose from "mongoose";
import {
  CashLedger,
  CommissionRule,
  DailySummary,
  Shop,
  Transaction,
  Wallet,
  WalletCycle,
} from "@/models";
import { calculateCommissionFromRules } from "@/lib/commission-engine";
import {
  computeReversalImpact,
  computeTransactionImpact,
  getLimitBucket,
} from "@/lib/financial-engine";
import { logAudit } from "@/lib/audit";
import { withOptionalTransaction } from "@/lib/db";
import { AppError } from "@/lib/api-helpers";
import { getDateKey, getMonthKey } from "@/lib/utils";
import type { SessionPayload } from "@/lib/auth";
import { verifyShopPassword } from "@/lib/auth";
import type { TransactionType } from "@/lib/constants";

function sessionOpts(session: mongoose.ClientSession | null) {
  return session ? { session } : {};
}

async function ensureWalletCycle(params: {
  shopId: mongoose.Types.ObjectId;
  walletId: mongoose.Types.ObjectId;
  monthKey: string;
  limitPiastres: number;
  currentBalancePiastres: number;
  session: mongoose.ClientSession | null;
}) {
  const existing = await WalletCycle.findOne(
    { walletId: params.walletId, monthKey: params.monthKey },
    null,
    sessionOpts(params.session)
  );
  if (existing) return existing;

  const [created] = await WalletCycle.create(
    [
      {
        shopId: params.shopId,
        walletId: params.walletId,
        monthKey: params.monthKey,
        limitPiastres: params.limitPiastres,
        usedPiastres: 0,
        usedWithdrawPiastres: 0,
        usedDepositPiastres: 0,
        usedTransferPiastres: 0,
        openingBalancePiastres: params.currentBalancePiastres,
        closingBalancePiastres: params.currentBalancePiastres,
        transactionCount: 0,
      },
    ],
    sessionOpts(params.session)
  );
  return created;
}

export async function recordCashLedgerEntry(params: {
  shopId: mongoose.Types.ObjectId;
  entryType:
    | "opening"
    | "transaction_in"
    | "transaction_out"
    | "adjustment_in"
    | "adjustment_out"
    | "expense"
    | "reversal";
  amountPiastres: number;
  notes: string;
  entryDate: Date;
  createdBy: mongoose.Types.ObjectId;
  createdByName: string;
  transactionId?: mongoose.Types.ObjectId | null;
  expenseId?: mongoose.Types.ObjectId | null;
  session: mongoose.ClientSession | null;
}) {
  const shop = await Shop.findByIdAndUpdate(
    params.shopId,
    { $inc: { currentCashPiastres: params.amountPiastres } },
    { new: true, ...sessionOpts(params.session) }
  );

  if (!shop) {
    throw new AppError("المحل غير موجود", 404);
  }

  const [entry] = await CashLedger.create(
    [
      {
        shopId: params.shopId,
        entryType: params.entryType,
        amountPiastres: params.amountPiastres,
        balanceAfterPiastres: shop.currentCashPiastres,
        transactionId: params.transactionId ?? null,
        expenseId: params.expenseId ?? null,
        notes: params.notes,
        entryDate: params.entryDate,
        dateKey: getDateKey(params.entryDate),
        createdBy: params.createdBy,
        createdByName: params.createdByName,
      },
    ],
    sessionOpts(params.session)
  );

  return { entry, balanceAfterPiastres: shop.currentCashPiastres };
}

export async function upsertDailySummaryDelta(params: {
  shopId: mongoose.Types.ObjectId;
  dateKey: string;
  transactionCountDelta?: number;
  volumeDelta?: number;
  commissionDelta?: number;
  transactionCostDelta?: number;
  expenseDelta?: number;
  netProfitDelta?: number;
  cashInDelta?: number;
  cashOutDelta?: number;
  expectedCashAfter?: number;
  session: mongoose.ClientSession | null;
}) {
  const update: Record<string, unknown> = {
    $inc: {
      transactionCount: params.transactionCountDelta ?? 0,
      volumePiastres: params.volumeDelta ?? 0,
      commissionPiastres: params.commissionDelta ?? 0,
      transactionCostPiastres: params.transactionCostDelta ?? 0,
      expensePiastres: params.expenseDelta ?? 0,
      netProfitPiastres: params.netProfitDelta ?? 0,
      cashInPiastres: params.cashInDelta ?? 0,
      cashOutPiastres: params.cashOutDelta ?? 0,
    },
  };

  if (typeof params.expectedCashAfter === "number") {
    update.$set = { closingExpectedCashPiastres: params.expectedCashAfter };
  }

  await DailySummary.findOneAndUpdate(
    { shopId: params.shopId, dateKey: params.dateKey },
    update,
    { upsert: true, new: true, ...sessionOpts(params.session) }
  );
}

export async function createFinancialTransaction(params: {
  sessionUser: SessionPayload & { shopId: string };
  type: Exclude<TransactionType, "reversal">;
  walletId: string;
  destinationWalletId?: string;
  amountPiastres: number;
  cashAmountPiastres?: number;
  commissionPiastres?: number;
  commissionSource: "auto" | "manual";
  transactionCostPiastres?: number;
  customerPhone?: string;
  referenceNumber?: string;
  notes?: string;
  transactionDate: Date;
  idempotencyKey?: string;
  ipAddress?: string;
}) {
  const shopObjId = new mongoose.Types.ObjectId(params.sessionUser.shopId);
  const userObjId = new mongoose.Types.ObjectId(params.sessionUser.userId);
  const dateKey = getDateKey(params.transactionDate);
  const monthKey = getMonthKey(params.transactionDate);

  return withOptionalTransaction(async (session) => {
    // 1. Idempotency check
    if (params.idempotencyKey) {
      const duplicate = await Transaction.findOne(
        { shopId: shopObjId, idempotencyKey: params.idempotencyKey },
        null,
        sessionOpts(session)
      ).lean();
      if (duplicate) {
        return { transaction: duplicate, deduplicated: true };
      }
    }

    // 2. Load source wallet (strictly scoped to shopId!)
    const sourceWallet = await Wallet.findOne(
      { _id: params.walletId, shopId: shopObjId },
      null,
      sessionOpts(session)
    );
    if (!sourceWallet) {
      throw new AppError("المحفظة المختارة غير موجودة", 404);
    }
    if (sourceWallet.status !== "active") {
      throw new AppError("المحفظة المختارة غير نشطة", 400);
    }

    // 3. Load destination wallet for wallet_to_wallet
    let destWallet = null;
    if (params.type === "wallet_to_wallet") {
      if (!params.destinationWalletId) {
        throw new AppError("يجب اختيار المحفظة المستقبلة للتحويل بين المحافظ", 400);
      }
      if (params.destinationWalletId === params.walletId) {
        throw new AppError("لا يمكن التحويل من المحفظة إلى نفسها", 400);
      }
      destWallet = await Wallet.findOne(
        { _id: params.destinationWalletId, shopId: shopObjId },
        null,
        sessionOpts(session)
      );
      if (!destWallet) {
        throw new AppError("المحفظة المستقبلة غير موجودة", 404);
      }
      if (destWallet.status !== "active") {
        throw new AppError("المحفظة المستقبلة غير نشطة", 400);
      }
    }

    // 4. Calculate profit / commission
    let calculatedCommissionPiastres = 0;
    let finalCommissionPiastres = 0;
    let finalCostPiastres = 0;
    let matchedRule = false;

    if (params.type === "send" || params.type === "receive") {
      if (typeof params.cashAmountPiastres !== "number" || params.cashAmountPiastres < 0) {
        throw new AppError("يرجى إدخال المبلغ النقدي بشكل صحيح", 400);
      }
      const rawDiff =
        params.type === "send"
          ? params.cashAmountPiastres - params.amountPiastres
          : params.amountPiastres - params.cashAmountPiastres;
      calculatedCommissionPiastres = rawDiff;
      finalCommissionPiastres = rawDiff;
      finalCostPiastres = 0;
    } else {
      const rules = await CommissionRule.find(
        { shopId: shopObjId, isActive: true, transactionType: params.type },
        null,
        sessionOpts(session)
      ).lean();

      const calc = calculateCommissionFromRules(
        rules,
        sourceWallet.providerCode,
        params.type,
        params.amountPiastres
      );
      matchedRule = calc.matchedRule;
      calculatedCommissionPiastres = calc.commissionPiastres;
      finalCommissionPiastres =
        params.commissionSource === "manual" && typeof params.commissionPiastres === "number"
          ? Math.round(params.commissionPiastres)
          : calculatedCommissionPiastres;

      finalCostPiastres =
        typeof params.transactionCostPiastres === "number"
          ? Math.round(params.transactionCostPiastres)
          : calc.transactionCostPiastres;
    }

    // 5. Compute financial impact centrally
    const impact = computeTransactionImpact({
      type: params.type,
      amountPiastres: params.amountPiastres,
      cashAmountPiastres: params.cashAmountPiastres,
      commissionPiastres: Math.max(0, finalCommissionPiastres),
      transactionCostPiastres: finalCostPiastres,
    });

    // 6. Validate wallet balance when decreasing
    if (impact.walletDeltaPiastres < 0) {
      const needed = Math.abs(impact.walletDeltaPiastres);
      if (sourceWallet.currentBalancePiastres < needed) {
        throw new AppError(
          `رصيد المحفظة غير كافٍ. الرصيد المتاح: ${(sourceWallet.currentBalancePiastres / 100).toFixed(2)} ج.م`,
          400
        );
      }
    }

    // 7. Validate physical cash balance when decreasing
    if (impact.cashDeltaPiastres < 0) {
      const shop = await Shop.findById(shopObjId, "currentCashPiastres", sessionOpts(session));
      if (!shop) throw new AppError("المحل غير موجود", 404);
      const neededCash = Math.abs(impact.cashDeltaPiastres);
      if (shop.currentCashPiastres < neededCash) {
        throw new AppError(
          `الرصيد النقدي في المحل غير كافٍ. المتاح: ${(shop.currentCashPiastres / 100).toFixed(2)} ج.م`,
          400
        );
      }
    }

    // 8. Atomically update wallet balance(s)
    const updatedSource = await Wallet.findOneAndUpdate(
      { _id: sourceWallet._id, shopId: shopObjId },
      {
        $inc: { currentBalancePiastres: impact.walletDeltaPiastres },
        $set: { lastTransactionAt: params.transactionDate },
      },
      { new: true, ...sessionOpts(session) }
    );
    if (!updatedSource) throw new AppError("تعذر تحديث رصيد المحفظة", 500);

    if (destWallet && impact.destinationWalletDeltaPiastres !== 0) {
      await Wallet.findOneAndUpdate(
        { _id: destWallet._id, shopId: shopObjId },
        {
          $inc: { currentBalancePiastres: impact.destinationWalletDeltaPiastres },
          $set: { lastTransactionAt: params.transactionDate },
        },
        { new: true, ...sessionOpts(session) }
      );
    }

    // 9. Update WalletCycle for monthly limit tracking
    const countsTowardLimit =
      !sourceWallet.limitCountTypes?.length ||
      sourceWallet.limitCountTypes.includes(params.type);

    const cycle = await ensureWalletCycle({
      shopId: shopObjId,
      walletId: sourceWallet._id as mongoose.Types.ObjectId,
      monthKey,
      limitPiastres: sourceWallet.monthlyLimitPiastres,
      currentBalancePiastres: sourceWallet.currentBalancePiastres,
      session,
    });

    const bucket = getLimitBucket(params.type);
    const cycleInc: Record<string, number> = { transactionCount: 1 };
    if (countsTowardLimit) {
      cycleInc.usedPiastres = params.amountPiastres;
      if (bucket === "withdraw") cycleInc.usedWithdrawPiastres = params.amountPiastres;
      if (bucket === "deposit") cycleInc.usedDepositPiastres = params.amountPiastres;
      if (bucket === "transfer") cycleInc.usedTransferPiastres = params.amountPiastres;
    }

    await WalletCycle.updateOne(
      { _id: cycle._id },
      {
        $inc: cycleInc,
        $set: {
          closingBalancePiastres: updatedSource.currentBalancePiastres,
          limitPiastres: sourceWallet.monthlyLimitPiastres,
        },
      },
      sessionOpts(session)
    );

    // 10. Create Transaction record
    const [tx] = await Transaction.create(
      [
        {
          shopId: shopObjId,
          type: params.type,
          walletId: sourceWallet._id,
          destinationWalletId: destWallet ? destWallet._id : null,
          amountPiastres: params.amountPiastres,
          commissionPiastres: finalCommissionPiastres,
          calculatedCommissionPiastres,
          commissionSource: matchedRule ? params.commissionSource : "manual",
          transactionCostPiastres: finalCostPiastres,
          netProfitPiastres: impact.netProfitPiastres,
          walletDeltaPiastres: impact.walletDeltaPiastres,
          destinationWalletDeltaPiastres: impact.destinationWalletDeltaPiastres,
          cashDeltaPiastres: impact.cashDeltaPiastres,
          customerPhone: params.customerPhone ?? "",
          referenceNumber: params.referenceNumber ?? "",
          notes: params.notes ?? "",
          transactionDate: params.transactionDate,
          dateKey,
          monthKey,
          status: "completed",
          idempotencyKey: params.idempotencyKey,
          createdBy: userObjId,
          createdByName: params.sessionUser.name,
        },
      ],
      sessionOpts(session)
    );

    // 11. Append CashLedger entry if physical cash changes
    let expectedCashAfter: number | undefined;
    if (impact.cashDeltaPiastres !== 0) {
      const cashResult = await recordCashLedgerEntry({
        shopId: shopObjId,
        entryType: impact.cashDeltaPiastres > 0 ? "transaction_in" : "transaction_out",
        amountPiastres: impact.cashDeltaPiastres,
        notes: params.notes || `عملية ${params.type} على ${sourceWallet.displayName}`,
        entryDate: params.transactionDate,
        createdBy: userObjId,
        createdByName: params.sessionUser.name,
        transactionId: tx._id as mongoose.Types.ObjectId,
        session,
      });
      expectedCashAfter = cashResult.balanceAfterPiastres;
    }

    // 12. Update DailySummary
    await upsertDailySummaryDelta({
      shopId: shopObjId,
      dateKey,
      transactionCountDelta: 1,
      volumeDelta: params.amountPiastres,
      commissionDelta: finalCommissionPiastres,
      transactionCostDelta: finalCostPiastres,
      netProfitDelta: impact.netProfitPiastres,
      cashInDelta: impact.cashDeltaPiastres > 0 ? impact.cashDeltaPiastres : 0,
      cashOutDelta: impact.cashDeltaPiastres < 0 ? Math.abs(impact.cashDeltaPiastres) : 0,
      expectedCashAfter,
      session,
    });

    // 13. Audit Log
    await logAudit({
      shopId: params.sessionUser.shopId,
      userId: params.sessionUser.userId,
      userName: params.sessionUser.name,
      userRole: params.sessionUser.role,
      action: "transaction.create",
      entityType: "Transaction",
      entityId: String(tx._id),
      details: {
        type: params.type,
        amountPiastres: params.amountPiastres,
        commissionPiastres: finalCommissionPiastres,
        commissionSource: matchedRule ? params.commissionSource : "manual",
        walletId: String(sourceWallet._id),
      },
      ipAddress: params.ipAddress,
      session,
    });

    return { transaction: tx.toObject(), deduplicated: false };
  });
}

export async function reverseFinancialTransaction(params: {
  sessionUser: SessionPayload & { shopId: string };
  transactionId: string;
  reason: string;
  ipAddress?: string;
}) {
  const shopObjId = new mongoose.Types.ObjectId(params.sessionUser.shopId);
  const userObjId = new mongoose.Types.ObjectId(params.sessionUser.userId);
  const now = new Date();
  const dateKey = getDateKey(now);

  return withOptionalTransaction(async (session) => {
    const original = await Transaction.findOne(
      { _id: params.transactionId, shopId: shopObjId },
      null,
      sessionOpts(session)
    );
    if (!original) {
      throw new AppError("العملية غير موجودة", 404);
    }
    if (original.type === "reversal") {
      throw new AppError("لا يمكن عكس عملية عكسية", 400);
    }
    if (original.status === "reversed") {
      throw new AppError("تم عكس هذه العملية بالفعل", 400);
    }

    const revImpact = computeReversalImpact(original);

    // Reverse source wallet
    const updatedSource = await Wallet.findOneAndUpdate(
      { _id: original.walletId, shopId: shopObjId },
      { $inc: { currentBalancePiastres: revImpact.walletDeltaPiastres } },
      { new: true, ...sessionOpts(session) }
    );

    // Reverse destination wallet if applicable
    if (original.destinationWalletId && revImpact.destinationWalletDeltaPiastres !== 0) {
      await Wallet.findOneAndUpdate(
        { _id: original.destinationWalletId, shopId: shopObjId },
        { $inc: { currentBalancePiastres: revImpact.destinationWalletDeltaPiastres } },
        sessionOpts(session)
      );
    }

    // Reverse wallet cycle usage for the original monthKey
    const bucket = getLimitBucket(original.type);
    const cycleDec: Record<string, number> = {
      usedPiastres: -original.amountPiastres,
      transactionCount: -1,
    };
    if (bucket === "withdraw") cycleDec.usedWithdrawPiastres = -original.amountPiastres;
    if (bucket === "deposit") cycleDec.usedDepositPiastres = -original.amountPiastres;
    if (bucket === "transfer") cycleDec.usedTransferPiastres = -original.amountPiastres;

    await WalletCycle.updateOne(
      { walletId: original.walletId, monthKey: original.monthKey },
      {
        $inc: cycleDec,
        ...(updatedSource
          ? { $set: { closingBalancePiastres: updatedSource.currentBalancePiastres } }
          : {}),
      },
      sessionOpts(session)
    );

    // Create reversal transaction record (never delete original!)
    const [reversalTx] = await Transaction.create(
      [
        {
          shopId: shopObjId,
          type: "reversal",
          walletId: original.walletId,
          destinationWalletId: original.destinationWalletId ?? null,
          amountPiastres: original.amountPiastres,
          commissionPiastres: revImpact.commissionPiastres,
          calculatedCommissionPiastres: 0,
          commissionSource: "manual",
          transactionCostPiastres: revImpact.transactionCostPiastres,
          netProfitPiastres: revImpact.netProfitPiastres,
          walletDeltaPiastres: revImpact.walletDeltaPiastres,
          destinationWalletDeltaPiastres: revImpact.destinationWalletDeltaPiastres,
          cashDeltaPiastres: revImpact.cashDeltaPiastres,
          customerPhone: original.customerPhone,
          referenceNumber: original.referenceNumber,
          notes: `عكس عملية: ${params.reason}`,
          transactionDate: now,
          dateKey,
          monthKey: getMonthKey(now),
          status: "completed",
          reversalOfTransactionId: original._id,
          createdBy: userObjId,
          createdByName: params.sessionUser.name,
        },
      ],
      sessionOpts(session)
    );

    original.status = "reversed";
    original.reversedByTransactionId = reversalTx._id as mongoose.Types.ObjectId;
    await original.save(sessionOpts(session));

    // Append CashLedger reversal if cash changed
    let expectedCashAfter: number | undefined;
    if (revImpact.cashDeltaPiastres !== 0) {
      const cashRes = await recordCashLedgerEntry({
        shopId: shopObjId,
        entryType: "reversal",
        amountPiastres: revImpact.cashDeltaPiastres,
        notes: `عكس حركة نقدية: ${params.reason}`,
        entryDate: now,
        createdBy: userObjId,
        createdByName: params.sessionUser.name,
        transactionId: reversalTx._id as mongoose.Types.ObjectId,
        session,
      });
      expectedCashAfter = cashRes.balanceAfterPiastres;
    }

    // Adjust original day summary
    await upsertDailySummaryDelta({
      shopId: shopObjId,
      dateKey: original.dateKey,
      transactionCountDelta: -1,
      volumeDelta: -original.amountPiastres,
      commissionDelta: revImpact.commissionPiastres,
      transactionCostDelta: revImpact.transactionCostPiastres,
      netProfitDelta: revImpact.netProfitPiastres,
      cashInDelta: original.cashDeltaPiastres > 0 ? -original.cashDeltaPiastres : 0,
      cashOutDelta: original.cashDeltaPiastres < 0 ? -Math.abs(original.cashDeltaPiastres) : 0,
      expectedCashAfter,
      session,
    });

    await logAudit({
      shopId: params.sessionUser.shopId,
      userId: params.sessionUser.userId,
      userName: params.sessionUser.name,
      userRole: params.sessionUser.role,
      action: "transaction.reverse",
      entityType: "Transaction",
      entityId: String(original._id),
      details: {
        reversalTransactionId: String(reversalTx._id),
        reason: params.reason,
      },
      ipAddress: params.ipAddress,
      session,
    });

    return { original: original.toObject(), reversal: reversalTx.toObject() };
  });
}

export async function editFinancialTransaction(params: {
  sessionUser: SessionPayload & { shopId: string };
  transactionId: string;
  amountPiastres: number;
  cashAmountPiastres: number;
  shopPassword: string;
  ipAddress?: string;
}) {
  await verifyShopPassword(params.sessionUser.shopId, params.shopPassword);

  const shopObjId = new mongoose.Types.ObjectId(params.sessionUser.shopId);
  const userObjId = new mongoose.Types.ObjectId(params.sessionUser.userId);
  const now = new Date();

  return withOptionalTransaction(async (session) => {
    const tx = await Transaction.findOne(
      { _id: params.transactionId, shopId: shopObjId },
      null,
      sessionOpts(session)
    );
    if (!tx) {
      throw new AppError("العملية غير موجودة", 404);
    }
    if (tx.type === "reversal") {
      throw new AppError("لا يمكن تعديل عملية عكسية", 400);
    }
    if (tx.status !== "completed") {
      throw new AppError("لا يمكن تعديل عملية معكوسة", 400);
    }

    const newAmountPiastres = Math.round(params.amountPiastres);
    const newCashAmountPiastres = Math.round(params.cashAmountPiastres);

    let newCommissionPiastres = 0;
    if (tx.type === "send") {
      newCommissionPiastres = newCashAmountPiastres - newAmountPiastres;
    } else if (tx.type === "receive") {
      newCommissionPiastres = newAmountPiastres - newCashAmountPiastres;
    } else {
      newCommissionPiastres = Math.max(0, newCashAmountPiastres - newAmountPiastres);
    }

    const newImpact = computeTransactionImpact({
      type: tx.type as Exclude<TransactionType, "reversal">,
      amountPiastres: newAmountPiastres,
      cashAmountPiastres: newCashAmountPiastres,
      commissionPiastres: Math.max(0, newCommissionPiastres),
      transactionCostPiastres: tx.transactionCostPiastres,
    });

    const walletDiff = newImpact.walletDeltaPiastres - tx.walletDeltaPiastres;
    const cashDiff = newImpact.cashDeltaPiastres - tx.cashDeltaPiastres;
    const amountDiff = newAmountPiastres - tx.amountPiastres;
    const commissionDiff = newCommissionPiastres - tx.commissionPiastres;
    const netProfitDiff = newImpact.netProfitPiastres - tx.netProfitPiastres;

    const wallet = await Wallet.findOne(
      { _id: tx.walletId, shopId: shopObjId },
      null,
      sessionOpts(session)
    );
    if (!wallet) {
      throw new AppError("المحفظة المرتبطة غير موجودة", 404);
    }
    if (wallet.currentBalancePiastres + walletDiff < 0) {
      throw new AppError(
        `رصيد المحفظة غير كافٍ لتطبيق هذا التعديل. المتاح: ${(wallet.currentBalancePiastres / 100).toFixed(2)} ج.م`,
        400
      );
    }

    if (cashDiff < 0) {
      const shop = await Shop.findById(shopObjId, "currentCashPiastres", sessionOpts(session));
      if (!shop) throw new AppError("المحل غير موجود", 404);
      if (shop.currentCashPiastres + cashDiff < 0) {
        throw new AppError(
          `الرصيد النقدي في المحل غير كافٍ لتطبيق هذا التعديل. المتاح: ${(shop.currentCashPiastres / 100).toFixed(2)} ج.م`,
          400
        );
      }
    }

    const updatedWallet = await Wallet.findOneAndUpdate(
      { _id: tx.walletId, shopId: shopObjId },
      { $inc: { currentBalancePiastres: walletDiff } },
      { new: true, ...sessionOpts(session) }
    );

    if (amountDiff !== 0) {
      const bucket = getLimitBucket(tx.type);
      const cycleInc: Record<string, number> = { usedPiastres: amountDiff };
      if (bucket === "withdraw") cycleInc.usedWithdrawPiastres = amountDiff;
      if (bucket === "deposit") cycleInc.usedDepositPiastres = amountDiff;
      if (bucket === "transfer") cycleInc.usedTransferPiastres = amountDiff;

      await WalletCycle.updateOne(
        { walletId: tx.walletId, monthKey: tx.monthKey },
        {
          $inc: cycleInc,
          ...(updatedWallet
            ? { $set: { closingBalancePiastres: updatedWallet.currentBalancePiastres } }
            : {}),
        },
        sessionOpts(session)
      );
    }

    let expectedCashAfter: number | undefined;
    if (cashDiff !== 0) {
      const cashRes = await recordCashLedgerEntry({
        shopId: shopObjId,
        entryType: cashDiff > 0 ? "adjustment_in" : "adjustment_out",
        amountPiastres: cashDiff,
        notes: `تعديل عملية مالية (${wallet.displayName})`,
        entryDate: now,
        createdBy: userObjId,
        createdByName: params.sessionUser.name,
        transactionId: tx._id as mongoose.Types.ObjectId,
        session,
      });
      expectedCashAfter = cashRes.balanceAfterPiastres;
    }

    const oldCashIn = tx.cashDeltaPiastres > 0 ? tx.cashDeltaPiastres : 0;
    const oldCashOut = tx.cashDeltaPiastres < 0 ? Math.abs(tx.cashDeltaPiastres) : 0;
    const newCashIn = newImpact.cashDeltaPiastres > 0 ? newImpact.cashDeltaPiastres : 0;
    const newCashOut =
      newImpact.cashDeltaPiastres < 0 ? Math.abs(newImpact.cashDeltaPiastres) : 0;

    await upsertDailySummaryDelta({
      shopId: shopObjId,
      dateKey: tx.dateKey,
      volumeDelta: amountDiff,
      commissionDelta: commissionDiff,
      netProfitDelta: netProfitDiff,
      cashInDelta: newCashIn - oldCashIn,
      cashOutDelta: newCashOut - oldCashOut,
      expectedCashAfter,
      session,
    });

    const previousSnapshot = {
      amountPiastres: tx.amountPiastres,
      cashDeltaPiastres: tx.cashDeltaPiastres,
      commissionPiastres: tx.commissionPiastres,
      netProfitPiastres: tx.netProfitPiastres,
    };

    tx.amountPiastres = newAmountPiastres;
    tx.commissionPiastres = newCommissionPiastres;
    tx.calculatedCommissionPiastres = newCommissionPiastres;
    tx.netProfitPiastres = newImpact.netProfitPiastres;
    tx.walletDeltaPiastres = newImpact.walletDeltaPiastres;
    tx.cashDeltaPiastres = newImpact.cashDeltaPiastres;
    await tx.save(sessionOpts(session));

    await logAudit({
      shopId: params.sessionUser.shopId,
      userId: params.sessionUser.userId,
      userName: params.sessionUser.name,
      userRole: params.sessionUser.role,
      action: "transaction.edit",
      entityType: "Transaction",
      entityId: String(tx._id),
      details: {
        previous: previousSnapshot,
        updated: {
          amountPiastres: newAmountPiastres,
          cashDeltaPiastres: newImpact.cashDeltaPiastres,
          commissionPiastres: newCommissionPiastres,
          netProfitPiastres: newImpact.netProfitPiastres,
        },
      },
      ipAddress: params.ipAddress,
      session,
    });

    return { transaction: tx.toObject() };
  });
}

export async function deleteFinancialTransaction(params: {
  sessionUser: SessionPayload & { shopId: string };
  transactionId: string;
  shopPassword: string;
  ipAddress?: string;
}) {
  await verifyShopPassword(params.sessionUser.shopId, params.shopPassword);

  const shopObjId = new mongoose.Types.ObjectId(params.sessionUser.shopId);
  const userObjId = new mongoose.Types.ObjectId(params.sessionUser.userId);
  const now = new Date();

  return withOptionalTransaction(async (session) => {
    const tx = await Transaction.findOne(
      { _id: params.transactionId, shopId: shopObjId },
      null,
      sessionOpts(session)
    );
    if (!tx) {
      throw new AppError("العملية غير موجودة", 404);
    }

    if (tx.status === "completed") {
      const updatedSource = await Wallet.findOneAndUpdate(
        { _id: tx.walletId, shopId: shopObjId },
        { $inc: { currentBalancePiastres: -tx.walletDeltaPiastres } },
        { new: true, ...sessionOpts(session) }
      );

      if (tx.destinationWalletId && tx.destinationWalletDeltaPiastres !== 0) {
        await Wallet.findOneAndUpdate(
          { _id: tx.destinationWalletId, shopId: shopObjId },
          { $inc: { currentBalancePiastres: -tx.destinationWalletDeltaPiastres } },
          sessionOpts(session)
        );
      }

      if (tx.type !== "reversal") {
        const bucket = getLimitBucket(tx.type);
        const cycleDec: Record<string, number> = {
          usedPiastres: -tx.amountPiastres,
          transactionCount: -1,
        };
        if (bucket === "withdraw") cycleDec.usedWithdrawPiastres = -tx.amountPiastres;
        if (bucket === "deposit") cycleDec.usedDepositPiastres = -tx.amountPiastres;
        if (bucket === "transfer") cycleDec.usedTransferPiastres = -tx.amountPiastres;

        await WalletCycle.updateOne(
          { walletId: tx.walletId, monthKey: tx.monthKey },
          {
            $inc: cycleDec,
            ...(updatedSource
              ? { $set: { closingBalancePiastres: updatedSource.currentBalancePiastres } }
              : {}),
          },
          sessionOpts(session)
        );
      }

      let expectedCashAfter: number | undefined;
      if (tx.cashDeltaPiastres !== 0) {
        const cashRes = await recordCashLedgerEntry({
          shopId: shopObjId,
          entryType: "reversal",
          amountPiastres: -tx.cashDeltaPiastres,
          notes: `حذف عملية مالية (${updatedSource?.displayName || "محفظة"})`,
          entryDate: now,
          createdBy: userObjId,
          createdByName: params.sessionUser.name,
          session,
        });
        expectedCashAfter = cashRes.balanceAfterPiastres;
      }

      if (tx.type !== "reversal") {
        await upsertDailySummaryDelta({
          shopId: shopObjId,
          dateKey: tx.dateKey,
          transactionCountDelta: -1,
          volumeDelta: -tx.amountPiastres,
          commissionDelta: -tx.commissionPiastres,
          transactionCostDelta: -tx.transactionCostPiastres,
          netProfitDelta: -tx.netProfitPiastres,
          cashInDelta: tx.cashDeltaPiastres > 0 ? -tx.cashDeltaPiastres : 0,
          cashOutDelta: tx.cashDeltaPiastres < 0 ? -Math.abs(tx.cashDeltaPiastres) : 0,
          expectedCashAfter,
          session,
        });
      }
    }

    await Transaction.deleteOne({ _id: tx._id, shopId: shopObjId }, sessionOpts(session));

    await logAudit({
      shopId: params.sessionUser.shopId,
      userId: params.sessionUser.userId,
      userName: params.sessionUser.name,
      userRole: params.sessionUser.role,
      action: "transaction.delete",
      entityType: "Transaction",
      entityId: String(tx._id),
      details: {
        type: tx.type,
        amountPiastres: tx.amountPiastres,
        netProfitPiastres: tx.netProfitPiastres,
        dateKey: tx.dateKey,
      },
      ipAddress: params.ipAddress,
      session,
    });

    return { success: true };
  });
}

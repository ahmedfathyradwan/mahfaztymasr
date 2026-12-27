import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { TransactionType } from "@/lib/constants";

export interface ITransaction extends Document {
  shopId: mongoose.Types.ObjectId;
  type: TransactionType;
  walletId: mongoose.Types.ObjectId;
  destinationWalletId?: mongoose.Types.ObjectId | null;
  amountPiastres: number;
  commissionPiastres: number;
  calculatedCommissionPiastres: number;
  commissionSource: "auto" | "manual";
  transactionCostPiastres: number;
  netProfitPiastres: number;
  walletDeltaPiastres: number;
  destinationWalletDeltaPiastres: number;
  cashDeltaPiastres: number;
  customerPhone: string;
  referenceNumber: string;
  notes: string;
  transactionDate: Date;
  dateKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  status: "completed" | "reversed";
  reversedByTransactionId?: mongoose.Types.ObjectId | null;
  reversalOfTransactionId?: mongoose.Types.ObjectId | null;
  idempotencyKey?: string;
  createdBy: mongoose.Types.ObjectId;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    type: {
      type: String,
      enum: [
        "send",
        "receive",
        "cash_withdrawal",
        "cash_deposit",
        "wallet_transfer",
        "wallet_to_wallet",
        "mobile_recharge",
        "bill_payment",
        "other_service",
        "reversal",
      ],
      required: true,
      index: true,
    },
    walletId: { type: Schema.Types.ObjectId, ref: "Wallet", required: true, index: true },
    destinationWalletId: { type: Schema.Types.ObjectId, ref: "Wallet", default: null },
    amountPiastres: { type: Number, required: true, min: 0 },
    commissionPiastres: { type: Number, required: true, default: 0 },
    calculatedCommissionPiastres: { type: Number, default: 0 },
    commissionSource: { type: String, enum: ["auto", "manual"], default: "auto" },
    transactionCostPiastres: { type: Number, default: 0 },
    netProfitPiastres: { type: Number, required: true, default: 0 },
    walletDeltaPiastres: { type: Number, required: true, default: 0 },
    destinationWalletDeltaPiastres: { type: Number, default: 0 },
    cashDeltaPiastres: { type: Number, required: true, default: 0 },
    customerPhone: { type: String, default: "", trim: true, maxlength: 32 },
    referenceNumber: { type: String, default: "", trim: true, maxlength: 64 },
    notes: { type: String, default: "", trim: true, maxlength: 500 },
    transactionDate: { type: Date, required: true, default: Date.now, index: true },
    dateKey: { type: String, required: true, index: true },
    monthKey: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["completed", "reversed"],
      default: "completed",
      index: true,
    },
    reversedByTransactionId: { type: Schema.Types.ObjectId, ref: "Transaction", default: null },
    reversalOfTransactionId: { type: Schema.Types.ObjectId, ref: "Transaction", default: null },
    idempotencyKey: { type: String, trim: true, sparse: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, required: true },
  },
  { timestamps: true }
);

TransactionSchema.index({ shopId: 1, transactionDate: -1 });
TransactionSchema.index({ shopId: 1, dateKey: 1, status: 1 });
TransactionSchema.index({ shopId: 1, monthKey: 1, walletId: 1 });
TransactionSchema.index(
  { shopId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

export const Transaction: Model<ITransaction> =
  mongoose.models.Transaction ||
  mongoose.model<ITransaction>("Transaction", TransactionSchema);

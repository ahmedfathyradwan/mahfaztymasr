import mongoose, { Schema, type Document, type Model } from "mongoose";

export type CashLedgerEntryType =
  | "opening"
  | "transaction_in"
  | "transaction_out"
  | "adjustment_in"
  | "adjustment_out"
  | "expense"
  | "reversal";

export interface ICashLedger extends Document {
  shopId: mongoose.Types.ObjectId;
  entryType: CashLedgerEntryType;
  amountPiastres: number; // Signed delta (+in, -out)
  balanceAfterPiastres: number;
  transactionId?: mongoose.Types.ObjectId | null;
  expenseId?: mongoose.Types.ObjectId | null;
  notes: string;
  entryDate: Date;
  dateKey: string;
  createdBy: mongoose.Types.ObjectId;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const CashLedgerSchema = new Schema<ICashLedger>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    entryType: {
      type: String,
      enum: [
        "opening",
        "transaction_in",
        "transaction_out",
        "adjustment_in",
        "adjustment_out",
        "expense",
        "reversal",
      ],
      required: true,
      index: true,
    },
    amountPiastres: { type: Number, required: true },
    balanceAfterPiastres: { type: Number, required: true },
    transactionId: { type: Schema.Types.ObjectId, ref: "Transaction", default: null },
    expenseId: { type: Schema.Types.ObjectId, ref: "Expense", default: null },
    notes: { type: String, required: true, trim: true, maxlength: 500 },
    entryDate: { type: Date, required: true, default: Date.now, index: true },
    dateKey: { type: String, required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, required: true },
  },
  { timestamps: true }
);

CashLedgerSchema.index({ shopId: 1, entryDate: -1 });
CashLedgerSchema.index({ shopId: 1, dateKey: 1 });

export const CashLedger: Model<ICashLedger> =
  mongoose.models.CashLedger ||
  mongoose.model<ICashLedger>("CashLedger", CashLedgerSchema);

import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { ExpenseCategory } from "@/lib/constants";

export interface IExpense extends Document {
  shopId: mongoose.Types.ObjectId;
  title: string;
  category: ExpenseCategory;
  amountPiastres: number;
  expenseDate: Date;
  dateKey: string;
  monthKey: string;
  notes: string;
  deductedFromCash: boolean;
  cashLedgerId?: mongoose.Types.ObjectId | null;
  isVoided: boolean;
  voidReason?: string;
  createdBy: mongoose.Types.ObjectId;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    category: {
      type: String,
      enum: ["rent", "electricity", "internet", "salaries", "supplies", "maintenance", "other"],
      required: true,
      index: true,
    },
    amountPiastres: { type: Number, required: true, min: 1 },
    expenseDate: { type: Date, required: true, default: Date.now, index: true },
    dateKey: { type: String, required: true, index: true },
    monthKey: { type: String, required: true, index: true },
    notes: { type: String, default: "", trim: true, maxlength: 400 },
    deductedFromCash: { type: Boolean, default: true },
    cashLedgerId: { type: Schema.Types.ObjectId, ref: "CashLedger", default: null },
    isVoided: { type: Boolean, default: false, index: true },
    voidReason: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, required: true },
  },
  { timestamps: true }
);

ExpenseSchema.index({ shopId: 1, dateKey: 1, isVoided: 1 });

export const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>("Expense", ExpenseSchema);

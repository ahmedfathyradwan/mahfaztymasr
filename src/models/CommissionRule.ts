import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { TransactionType } from "@/lib/constants";

export interface ICommissionTier {
  minPiastres: number;
  maxPiastres: number;
  fixedPiastres: number;
  percentageBps: number; // 100 bps = 1%
}

export interface ICommissionRule extends Document {
  shopId: mongoose.Types.ObjectId;
  providerCode: string; // "*" for all providers or specific code
  transactionType: Exclude<TransactionType, "reversal">;
  mode: "fixed" | "percentage" | "tiered";
  fixedPiastres: number;
  percentageBps: number;
  minPiastres: number;
  maxPiastres?: number | null;
  transactionCostPiastres: number;
  tiers: ICommissionTier[];
  isActive: boolean;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const CommissionTierSchema = new Schema<ICommissionTier>(
  {
    minPiastres: { type: Number, required: true, min: 0 },
    maxPiastres: { type: Number, required: true, min: 0 },
    fixedPiastres: { type: Number, default: 0, min: 0 },
    percentageBps: { type: Number, default: 0, min: 0, max: 10000 },
  },
  { _id: false }
);

const CommissionRuleSchema = new Schema<ICommissionRule>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    providerCode: { type: String, required: true, default: "*", trim: true, lowercase: true },
    transactionType: {
      type: String,
      enum: [
        "cash_withdrawal",
        "cash_deposit",
        "wallet_transfer",
        "wallet_to_wallet",
        "mobile_recharge",
        "bill_payment",
        "other_service",
      ],
      required: true,
    },
    mode: { type: String, enum: ["fixed", "percentage", "tiered"], required: true },
    fixedPiastres: { type: Number, default: 0, min: 0 },
    percentageBps: { type: Number, default: 0, min: 0, max: 10000 },
    minPiastres: { type: Number, default: 0, min: 0 },
    maxPiastres: { type: Number, default: null, min: 0 },
    transactionCostPiastres: { type: Number, default: 0, min: 0 },
    tiers: { type: [CommissionTierSchema], default: [] },
    isActive: { type: Boolean, default: true },
    notes: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true }
);

CommissionRuleSchema.index(
  { shopId: 1, providerCode: 1, transactionType: 1 },
  { unique: true }
);

export const CommissionRule: Model<ICommissionRule> =
  mongoose.models.CommissionRule ||
  mongoose.model<ICommissionRule>("CommissionRule", CommissionRuleSchema);

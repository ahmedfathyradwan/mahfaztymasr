import mongoose, { Schema, type Document, type Model } from "mongoose";
import { DEFAULT_LIMIT_COUNT_TYPES, type TransactionType } from "@/lib/constants";

export interface IWallet extends Document {
  shopId: mongoose.Types.ObjectId;
  providerCode: string;
  providerNameAr: string;
  displayName: string;
  phoneNumber: string;
  openingBalancePiastres: number;
  currentBalancePiastres: number;
  monthlyLimitPiastres: number;
  withdrawLimitPiastres: number;
  depositLimitPiastres: number;
  transferLimitPiastres: number;
  lowBalanceThresholdPiastres: number;
  limitCountTypes: TransactionType[];
  color: string;
  secondaryColor: string;
  status: "active" | "inactive";
  lastTransactionAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const WalletSchema = new Schema<IWallet>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    providerCode: { type: String, required: true, trim: true, lowercase: true },
    providerNameAr: { type: String, required: true, trim: true },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    phoneNumber: { type: String, default: "", trim: true, maxlength: 32 },
    openingBalancePiastres: { type: Number, required: true, default: 0 },
    currentBalancePiastres: { type: Number, required: true, default: 0 },
    monthlyLimitPiastres: { type: Number, required: true, default: 200_000 * 100, min: 0 },
    withdrawLimitPiastres: { type: Number, default: 0, min: 0 },
    depositLimitPiastres: { type: Number, default: 0, min: 0 },
    transferLimitPiastres: { type: Number, default: 0, min: 0 },
    lowBalanceThresholdPiastres: { type: Number, default: 1000 * 100, min: 0 },
    limitCountTypes: {
      type: [String],
      default: () => [...DEFAULT_LIMIT_COUNT_TYPES],
    },
    color: { type: String, default: "#3B82F6" },
    secondaryColor: { type: String, default: "#1D4ED8" },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
    lastTransactionAt: { type: Date, default: null },
  },
  { timestamps: true }
);

WalletSchema.index({ shopId: 1, status: 1 });
WalletSchema.index({ shopId: 1, providerCode: 1 });

export const Wallet: Model<IWallet> =
  mongoose.models.Wallet || mongoose.model<IWallet>("Wallet", WalletSchema);

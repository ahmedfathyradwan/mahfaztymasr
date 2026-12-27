import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IWalletCycle extends Document {
  shopId: mongoose.Types.ObjectId;
  walletId: mongoose.Types.ObjectId;
  monthKey: string; // YYYY-MM
  limitPiastres: number;
  usedPiastres: number;
  usedWithdrawPiastres: number;
  usedDepositPiastres: number;
  usedTransferPiastres: number;
  openingBalancePiastres: number;
  closingBalancePiastres: number;
  transactionCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const WalletCycleSchema = new Schema<IWalletCycle>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    walletId: { type: Schema.Types.ObjectId, ref: "Wallet", required: true, index: true },
    monthKey: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    limitPiastres: { type: Number, required: true, default: 0, min: 0 },
    usedPiastres: { type: Number, required: true, default: 0, min: 0 },
    usedWithdrawPiastres: { type: Number, default: 0, min: 0 },
    usedDepositPiastres: { type: Number, default: 0, min: 0 },
    usedTransferPiastres: { type: Number, default: 0, min: 0 },
    openingBalancePiastres: { type: Number, default: 0 },
    closingBalancePiastres: { type: Number, default: 0 },
    transactionCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

WalletCycleSchema.index({ walletId: 1, monthKey: 1 }, { unique: true });
WalletCycleSchema.index({ shopId: 1, monthKey: 1 });

export const WalletCycle: Model<IWalletCycle> =
  mongoose.models.WalletCycle ||
  mongoose.model<IWalletCycle>("WalletCycle", WalletCycleSchema);

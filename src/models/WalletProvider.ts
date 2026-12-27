import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IWalletProvider extends Document {
  shopId: mongoose.Types.ObjectId | null;
  code: string;
  nameAr: string;
  nameEn: string;
  color: string;
  secondaryColor: string;
  isSystem: boolean;
  isActive: boolean;
  defaultMonthlyLimitPiastres: number;
  createdAt: Date;
  updatedAt: Date;
}

const WalletProviderSchema = new Schema<IWalletProvider>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", default: null, index: true },
    code: { type: String, required: true, trim: true, lowercase: true },
    nameAr: { type: String, required: true, trim: true, maxlength: 80 },
    nameEn: { type: String, default: "", trim: true, maxlength: 80 },
    color: { type: String, required: true, default: "#3B82F6" },
    secondaryColor: { type: String, default: "#1D4ED8" },
    isSystem: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    defaultMonthlyLimitPiastres: { type: Number, default: 200_000 * 100, min: 0 },
  },
  { timestamps: true }
);

WalletProviderSchema.index({ shopId: 1, code: 1 }, { unique: true });

export const WalletProvider: Model<IWalletProvider> =
  mongoose.models.WalletProvider ||
  mongoose.model<IWalletProvider>("WalletProvider", WalletProviderSchema);

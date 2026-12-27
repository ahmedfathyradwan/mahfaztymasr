import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IShop extends Document {
  name: string;
  slug: string;
  ownerName: string;
  phone: string;
  address: string;
  status: "active" | "suspended";
  subscriptionId: mongoose.Types.ObjectId | null;
  openingCashPiastres: number;
  currentCashPiastres: number;
  lowBalanceThresholdPiastres: number;
  settings: {
    currency: string;
    timezone: string;
    limitAlertPercent: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ShopSchema = new Schema<IShop>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, default: "", trim: true, maxlength: 32 },
    address: { type: String, default: "", trim: true, maxlength: 240 },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription", default: null },
    openingCashPiastres: { type: Number, default: 0 },
    currentCashPiastres: { type: Number, default: 0 },
    lowBalanceThresholdPiastres: { type: Number, default: 1000 * 100 },
    settings: {
      currency: { type: String, default: "EGP" },
      timezone: { type: String, default: "Africa/Cairo" },
      limitAlertPercent: { type: Number, default: 80, min: 10, max: 100 },
    },
  },
  { timestamps: true }
);

export const Shop: Model<IShop> =
  mongoose.models.Shop || mongoose.model<IShop>("Shop", ShopSchema);

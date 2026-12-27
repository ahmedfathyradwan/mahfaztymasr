import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISubscription extends Document {
  shopId: mongoose.Types.ObjectId;
  planName: string;
  pricePiastres: number;
  startDate: Date;
  endDate: Date;
  status: "active" | "expired" | "cancelled";
  maxWallets: number;
  maxTransactionsPerMonth: number;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    planName: { type: String, required: true, trim: true, default: "الباقة القياسية" },
    pricePiastres: { type: Number, required: true, default: 0, min: 0 },
    startDate: { type: Date, required: true, default: Date.now },
    endDate: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ["active", "expired", "cancelled"],
      default: "active",
      index: true,
    },
    maxWallets: { type: Number, default: 20, min: 1 },
    maxTransactionsPerMonth: { type: Number, default: 10000, min: 1 },
    notes: { type: String, default: "", maxlength: 400 },
  },
  { timestamps: true }
);

export const Subscription: Model<ISubscription> =
  mongoose.models.Subscription ||
  mongoose.model<ISubscription>("Subscription", SubscriptionSchema);

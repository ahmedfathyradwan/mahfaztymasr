import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IDailySummary extends Document {
  shopId: mongoose.Types.ObjectId;
  dateKey: string; // YYYY-MM-DD
  transactionCount: number;
  volumePiastres: number;
  commissionPiastres: number;
  transactionCostPiastres: number;
  expensePiastres: number;
  netProfitPiastres: number;
  cashInPiastres: number;
  cashOutPiastres: number;
  openingCashPiastres: number;
  closingExpectedCashPiastres: number;
  closingActualCashPiastres?: number | null;
  cashDifferencePiastres?: number | null;
  isClosed: boolean;
  closedAt?: Date | null;
  closedBy?: mongoose.Types.ObjectId | null;
  closedByName?: string;
  closingNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

const DailySummarySchema = new Schema<IDailySummary>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: "Shop", required: true, index: true },
    dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    transactionCount: { type: Number, default: 0 },
    volumePiastres: { type: Number, default: 0 },
    commissionPiastres: { type: Number, default: 0 },
    transactionCostPiastres: { type: Number, default: 0 },
    expensePiastres: { type: Number, default: 0 },
    netProfitPiastres: { type: Number, default: 0 },
    cashInPiastres: { type: Number, default: 0 },
    cashOutPiastres: { type: Number, default: 0 },
    openingCashPiastres: { type: Number, default: 0 },
    closingExpectedCashPiastres: { type: Number, default: 0 },
    closingActualCashPiastres: { type: Number, default: null },
    cashDifferencePiastres: { type: Number, default: null },
    isClosed: { type: Boolean, default: false },
    closedAt: { type: Date, default: null },
    closedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    closedByName: { type: String, default: "" },
    closingNotes: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: true }
);

DailySummarySchema.index({ shopId: 1, dateKey: 1 }, { unique: true });

export const DailySummary: Model<IDailySummary> =
  mongoose.models.DailySummary ||
  mongoose.model<IDailySummary>("DailySummary", DailySummarySchema);

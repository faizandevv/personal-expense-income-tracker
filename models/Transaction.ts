import mongoose, { Schema, Document, Model, Types } from "mongoose";
import type { TransactionScope, TransactionType } from "@/types";

export interface ITransaction extends Document {
  userId: Types.ObjectId;
  type: TransactionType;
  amount: number;
  categoryId?: Types.ObjectId | null;
  accountId: Types.ObjectId;
  toAccountId?: Types.ObjectId | null;
  scope: TransactionScope;
  date: Date;
  note: string;
  isRecurring: boolean;
  createdAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["income", "expense", "transfer"],
      required: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },
    toAccountId: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      default: null,
    },
    scope: {
      type: String,
      enum: ["personal", "business"],
      default: "personal",
      required: true,
    },
    date: { type: Date, required: true, index: true },
    note: { type: String, default: "", trim: true },
    isRecurring: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

TransactionSchema.index({ userId: 1, date: -1 });
TransactionSchema.index({ userId: 1, type: 1, date: -1 });
TransactionSchema.index({ userId: 1, scope: 1, date: -1 });
TransactionSchema.index({ userId: 1, accountId: 1 });
TransactionSchema.index({ userId: 1, categoryId: 1 });

export const Transaction: Model<ITransaction> =
  mongoose.models.Transaction ||
  mongoose.model<ITransaction>("Transaction", TransactionSchema);

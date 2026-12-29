import mongoose, { Schema, Document, Model, Types } from "mongoose";
import type { AccountType } from "@/types";

export interface IAccount extends Document {
  userId: Types.ObjectId;
  name: string;
  type: AccountType;
  openingBalance: number;
  currentBalance: number;
  createdAt: Date;
}

const AccountSchema = new Schema<IAccount>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["cash", "bank", "wallet", "card"],
      required: true,
    },
    openingBalance: { type: Number, required: true, default: 0 },
    currentBalance: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

AccountSchema.index({ userId: 1, name: 1 });

export const Account: Model<IAccount> =
  mongoose.models.Account || mongoose.model<IAccount>("Account", AccountSchema);

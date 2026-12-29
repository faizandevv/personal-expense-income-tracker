import mongoose, { Schema, Document, Model, Types } from "mongoose";
import type { CategoryType } from "@/types";

export interface ICategory extends Document {
  userId: Types.ObjectId;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  monthlyBudget?: number | null;
}

const CategorySchema = new Schema<ICategory>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  name: { type: String, required: true, trim: true },
  type: {
    type: String,
    enum: ["income", "expense"],
    required: true,
  },
  color: { type: String, required: true, default: "#3b82f6" },
  icon: { type: String, required: true, default: "Tag" },
  monthlyBudget: { type: Number, default: null },
});

CategorySchema.index({ userId: 1, type: 1, name: 1 });

export const Category: Model<ICategory> =
  mongoose.models.Category ||
  mongoose.model<ICategory>("Category", CategorySchema);

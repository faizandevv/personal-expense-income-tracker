import { NextRequest, NextResponse } from "next/server";
import {
  isValidObjectId,
  requireApiSession,
  serverError,
} from "@/lib/api-helpers";
import { Category } from "@/models/Category";
import { Transaction } from "@/models/Transaction";
import { categorySchema } from "@/lib/validations";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Invalid category ID" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category data" },
        { status: 400 }
      );
    }

    const updated = await Category.findOneAndUpdate(
      { _id: id, userId: session.userId },
      {
        name: parsed.data.name,
        type: parsed.data.type,
        color: parsed.data.color,
        icon: parsed.data.icon,
        monthlyBudget:
          parsed.data.type === "expense"
            ? parsed.data.monthlyBudget ?? null
            : null,
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ category: updated });
  } catch (err) {
    return serverError(err, "Failed to update category");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Invalid category ID" },
        { status: 400 }
      );
    }

    const txCount = await Transaction.countDocuments({
      userId: session.userId,
      categoryId: id,
    });
    if (txCount > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete a category used by existing transactions. Reassign them first.",
        },
        { status: 400 }
      );
    }

    const deleted = await Category.findOneAndDelete({
      _id: id,
      userId: session.userId,
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return serverError(err, "Failed to delete category");
  }
}

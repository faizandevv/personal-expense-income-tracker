import { NextRequest, NextResponse } from "next/server";
import {
  isValidObjectId,
  requireApiSession,
  serverError,
} from "@/lib/api-helpers";
import { Account } from "@/models/Account";
import { Transaction } from "@/models/Transaction";
import { accountUpdateSchema } from "@/lib/validations";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = accountUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid account data" },
        { status: 400 }
      );
    }

    const existing = await Account.findOne({
      _id: id,
      userId: session.userId,
    });
    if (!existing) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (parsed.data.name !== undefined) existing.name = parsed.data.name;
    if (parsed.data.type !== undefined) existing.type = parsed.data.type;
    if (parsed.data.openingBalance !== undefined) {
      const diff = parsed.data.openingBalance - existing.openingBalance;
      existing.openingBalance = parsed.data.openingBalance;
      existing.currentBalance += diff;
    }

    await existing.save();
    return NextResponse.json({ account: existing });
  } catch (err) {
    return serverError(err, "Failed to update account");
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
      return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
    }

    const txCount = await Transaction.countDocuments({
      userId: session.userId,
      $or: [{ accountId: id }, { toAccountId: id }],
    });

    if (txCount > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete an account that has transactions. Delete or reassign its transactions first.",
        },
        { status: 400 }
      );
    }

    const deleted = await Account.findOneAndDelete({
      _id: id,
      userId: session.userId,
    });

    if (!deleted) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return serverError(err, "Failed to delete account");
  }
}

import { NextRequest, NextResponse } from "next/server";
import {
  isValidObjectId,
  requireApiSession,
  serverError,
} from "@/lib/api-helpers";
import { Transaction } from "@/models/Transaction";
import { transactionSchema } from "@/lib/validations";
import { runWithOptionalTransaction } from "@/lib/db-transaction";
import { applyBalanceEffect } from "@/lib/balance";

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
        { error: "Invalid transaction ID" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = transactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid transaction data" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const updatedId = await runWithOptionalTransaction(async (dbSession) => {
      const existing = await Transaction.findOne({
        _id: id,
        userId: session.userId,
      }).session(dbSession);

      if (!existing) {
        return null;
      }

      // 1. Revert previous balance impact
      await applyBalanceEffect(
        {
          userId: session.userId,
          type: existing.type,
          amount: existing.amount,
          accountId: existing.accountId.toString(),
          toAccountId: existing.toAccountId?.toString() ?? null,
        },
        -1,
        dbSession
      );

      // 2. Update transaction fields
      existing.type = data.type;
      existing.amount = data.amount;
      existing.categoryId =
        data.type === "transfer" ? null : (data.categoryId as never);
      existing.accountId = data.accountId as never;
      existing.toAccountId =
        data.type === "transfer" ? (data.toAccountId as never) : null;
      existing.scope = data.scope;
      existing.date = new Date(data.date);
      existing.note = data.note || "";
      existing.isRecurring = Boolean(data.isRecurring);

      await existing.save(dbSession ? { session: dbSession } : {});

      // 3. Apply new balance impact
      await applyBalanceEffect(
        {
          userId: session.userId,
          type: data.type,
          amount: data.amount,
          accountId: data.accountId,
          toAccountId: data.type === "transfer" ? data.toAccountId : null,
        },
        1,
        dbSession
      );

      return existing._id;
    });

    if (!updatedId) {
      return NextResponse.json(
        { error: "Transaction not found" },
        { status: 404 }
      );
    }

    const populated = await Transaction.findById(updatedId)
      .populate("categoryId", "name type color icon")
      .populate("accountId", "name type")
      .populate("toAccountId", "name type")
      .lean();

    return NextResponse.json({ transaction: populated });
  } catch (err) {
    return serverError(err, "Failed to update transaction");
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
        { error: "Invalid transaction ID" },
        { status: 400 }
      );
    }

    const deleted = await runWithOptionalTransaction(async (dbSession) => {
      const existing = await Transaction.findOne({
        _id: id,
        userId: session.userId,
      }).session(dbSession);

      if (!existing) return false;

      await applyBalanceEffect(
        {
          userId: session.userId,
          type: existing.type,
          amount: existing.amount,
          accountId: existing.accountId.toString(),
          toAccountId: existing.toAccountId?.toString() ?? null,
        },
        -1,
        dbSession
      );

      await Transaction.deleteOne(
        { _id: id, userId: session.userId },
        dbSession ? { session: dbSession } : {}
      );

      return true;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "Transaction not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return serverError(err, "Failed to delete transaction");
  }
}

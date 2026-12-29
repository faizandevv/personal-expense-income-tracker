import type { ClientSession } from "mongoose";
import { Account } from "@/models/Account";
import type { TransactionType } from "@/types";

interface BalanceEffectInput {
  userId: string;
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string | null;
}

/**
 * Applies (direction = 1) or reverts (direction = -1) a transaction's
 * impact on Account.currentBalance using atomic $inc updates.
 */
export async function applyBalanceEffect(
  input: BalanceEffectInput,
  direction: 1 | -1,
  session: ClientSession | null
): Promise<void> {
  const opts = session ? { session } : {};
  const delta = input.amount * direction;

  if (input.type === "income") {
    await Account.updateOne(
      { _id: input.accountId, userId: input.userId },
      { $inc: { currentBalance: delta } },
      opts
    );
  } else if (input.type === "expense") {
    await Account.updateOne(
      { _id: input.accountId, userId: input.userId },
      { $inc: { currentBalance: -delta } },
      opts
    );
  } else if (input.type === "transfer" && input.toAccountId) {
    await Account.updateOne(
      { _id: input.accountId, userId: input.userId },
      { $inc: { currentBalance: -delta } },
      opts
    );
    await Account.updateOne(
      { _id: input.toAccountId, userId: input.userId },
      { $inc: { currentBalance: delta } },
      opts
    );
  }
}

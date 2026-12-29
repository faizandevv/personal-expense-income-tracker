import { NextRequest, NextResponse } from "next/server";
import {
  isValidObjectId,
  requireApiSession,
  serverError,
} from "@/lib/api-helpers";
import { Transaction } from "@/models/Transaction";
import { Account } from "@/models/Account";
import { Category } from "@/models/Category";
import { transactionSchema } from "@/lib/validations";
import { runWithOptionalTransaction } from "@/lib/db-transaction";
import { applyBalanceEffect } from "@/lib/balance";
import { escapeCsvCell } from "@/lib/format";

export async function GET(request: NextRequest) {
  const { session, error } = await requireApiSession();
  if (error) return error;

  try {
    const sp = request.nextUrl.searchParams;
    const type = sp.get("type");
    const scope = sp.get("scope");
    const accountId = sp.get("accountId");
    const categoryId = sp.get("categoryId");
    const search = sp.get("search")?.trim();
    const startDate = sp.get("startDate");
    const endDate = sp.get("endDate");
    const exportType = sp.get("export");

    const page = Math.max(1, Number(sp.get("page") || "1") || 1);
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || "20") || 20));

    const filter: Record<string, unknown> = { userId: session.userId };

    if (type && ["income", "expense", "transfer"].includes(type)) {
      filter.type = type;
    }
    if (scope && ["personal", "business"].includes(scope)) {
      filter.scope = scope;
    }
    if (accountId && isValidObjectId(accountId)) {
      filter.$or = [{ accountId }, { toAccountId: accountId }];
    }
    if (categoryId && isValidObjectId(categoryId)) {
      filter.categoryId = categoryId;
    }
    if (startDate || endDate) {
      const dateFilter: Record<string, Date> = {};
      if (startDate) {
        const d = new Date(startDate);
        if (!Number.isNaN(d.getTime())) dateFilter.$gte = d;
      }
      if (endDate) {
        const d = new Date(endDate);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          dateFilter.$lte = d;
        }
      }
      if (Object.keys(dateFilter).length > 0) {
        filter.date = dateFilter;
      }
    }
    if (search) {
      filter.note = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }

    if (exportType === "csv") {
      const allRows = await Transaction.find(filter)
        .populate("categoryId", "name type color icon")
        .populate("accountId", "name type")
        .populate("toAccountId", "name type")
        .sort({ date: -1, createdAt: -1 })
        .lean();

      const header = [
        "Date",
        "Type",
        "Scope",
        "Category",
        "Account",
        "To Account",
        "Amount",
        "Recurring",
        "Note",
      ].join(",");

      const lines = allRows.map((tx) => {
        const cat = tx.categoryId as { name?: string } | null;
        const acc = tx.accountId as { name?: string } | null;
        const toAcc = tx.toAccountId as { name?: string } | null;
        return [
          escapeCsvCell(new Date(tx.date).toISOString().split("T")[0]),
          escapeCsvCell(tx.type),
          escapeCsvCell(tx.scope),
          escapeCsvCell(cat?.name || (tx.type === "transfer" ? "Transfer" : "")),
          escapeCsvCell(acc?.name || ""),
          escapeCsvCell(toAcc?.name || ""),
          escapeCsvCell(tx.amount),
          escapeCsvCell(tx.isRecurring ? "Yes" : "No"),
          escapeCsvCell(tx.note || ""),
        ].join(",");
      });

      const csv = [header, ...lines].join("\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="transactions-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`,
        },
      });
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .populate("categoryId", "name type color icon")
        .populate("accountId", "name type")
        .populate("toAccountId", "name type")
        .sort({ date: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Transaction.countDocuments(filter),
    ]);

    return NextResponse.json({
      transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return serverError(err, "Failed to fetch transactions");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;

    const body = await request.json();
    const parsed = transactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid transaction data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (!isValidObjectId(data.accountId)) {
      return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
    }
    if (data.toAccountId && !isValidObjectId(data.toAccountId)) {
      return NextResponse.json(
        { error: "Invalid destination account ID" },
        { status: 400 }
      );
    }
    if (data.categoryId && !isValidObjectId(data.categoryId)) {
      return NextResponse.json(
        { error: "Invalid category ID" },
        { status: 400 }
      );
    }

    // Verify ownership of referenced accounts & category
    const account = await Account.findOne({
      _id: data.accountId,
      userId: session.userId,
    });
    if (!account) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (data.type === "transfer" && data.toAccountId) {
      const toAccount = await Account.findOne({
        _id: data.toAccountId,
        userId: session.userId,
      });
      if (!toAccount) {
        return NextResponse.json(
          { error: "Destination account not found" },
          { status: 404 }
        );
      }
    } else if (data.categoryId) {
      const category = await Category.findOne({
        _id: data.categoryId,
        userId: session.userId,
      });
      if (!category) {
        return NextResponse.json(
          { error: "Category not found" },
          { status: 404 }
        );
      }
    }

    const createdId = await runWithOptionalTransaction(async (dbSession) => {
      const docs = await Transaction.create(
        [
          {
            userId: session.userId,
            type: data.type,
            amount: data.amount,
            categoryId: data.type === "transfer" ? null : data.categoryId,
            accountId: data.accountId,
            toAccountId: data.type === "transfer" ? data.toAccountId : null,
            scope: data.scope,
            date: new Date(data.date),
            note: data.note || "",
            isRecurring: Boolean(data.isRecurring),
          },
        ],
        dbSession ? { session: dbSession } : {}
      );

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

      return docs[0]._id;
    });

    const populated = await Transaction.findById(createdId)
      .populate("categoryId", "name type color icon")
      .populate("accountId", "name type")
      .populate("toAccountId", "name type")
      .lean();

    return NextResponse.json({ transaction: populated }, { status: 201 });
  } catch (err) {
    return serverError(err, "Failed to create transaction");
  }
}

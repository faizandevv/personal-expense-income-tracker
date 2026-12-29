import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireApiSession, serverError } from "@/lib/api-helpers";
import { Transaction } from "@/models/Transaction";
import { Account } from "@/models/Account";
import { Category } from "@/models/Category";
import { MONTH_NAMES } from "@/lib/format";
import type { CategoryBreakdownItem, MonthlySummaryItem } from "@/types";

export async function GET(request: NextRequest) {
  const { session, error } = await requireApiSession();
  if (error) return error;

  try {
    const now = new Date();
    const sp = request.nextUrl.searchParams;
    const year = Number(sp.get("year") || now.getFullYear()) || now.getFullYear();
    const month = Number(sp.get("month") || now.getMonth() + 1) || now.getMonth() + 1;
    const scope = sp.get("scope");

    const userObjectId = new mongoose.Types.ObjectId(session.userId);

    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);

    const baseMatch: Record<string, unknown> = {
      userId: userObjectId,
      type: { $in: ["income", "expense"] },
    };
    if (scope === "personal" || scope === "business") {
      baseMatch.scope = scope;
    }

    const [
      monthlyAgg,
      categoryAgg,
      scopeAgg,
      accounts,
      expenseCategories,
    ] = await Promise.all([
      // 1. Monthly Trend across the selected year using $year & $month
      Transaction.aggregate([
        {
          $match: {
            ...baseMatch,
            date: { $gte: yearStart, $lte: yearEnd },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$date" },
              month: { $month: "$date" },
              type: "$type",
            },
            total: { $sum: "$amount" },
          },
        },
      ]),

      // 2. Category Expense Breakdown for the selected month
      Transaction.aggregate([
        {
          $match: {
            ...baseMatch,
            type: "expense",
            date: { $gte: monthStart, $lte: monthEnd },
            categoryId: { $ne: null },
          },
        },
        {
          $group: {
            _id: "$categoryId",
            total: { $sum: "$amount" },
          },
        },
        { $sort: { total: -1 } },
      ]),

      // 3. Personal vs Business scope breakdown for the selected month
      Transaction.aggregate([
        {
          $match: {
            userId: userObjectId,
            type: { $in: ["income", "expense"] },
            date: { $gte: monthStart, $lte: monthEnd },
          },
        },
        {
          $group: {
            _id: { scope: "$scope", type: "$type" },
            total: { $sum: "$amount" },
          },
        },
      ]),

      Account.find({ userId: session.userId }).lean(),
      Category.find({ userId: session.userId, type: "expense" }).lean(),
    ]);

    // Build 12-month trend
    const monthlyTrend: MonthlySummaryItem[] = MONTH_NAMES.map((label, idx) => {
      const mNum = idx + 1;
      const incomeDoc = monthlyAgg.find(
        (d) => d._id.month === mNum && d._id.type === "income"
      );
      const expenseDoc = monthlyAgg.find(
        (d) => d._id.month === mNum && d._id.type === "expense"
      );
      const income = incomeDoc?.total ?? 0;
      const expense = expenseDoc?.total ?? 0;
      const netSavings = income - expense;
      const savingsRate =
        income > 0 ? Math.round((netSavings / income) * 1000) / 10 : 0;

      return {
        month: mNum,
        label,
        income,
        expense,
        netSavings,
        savingsRate,
      };
    });

    const selectedMonthStats = monthlyTrend[month - 1] ?? {
      income: 0,
      expense: 0,
      netSavings: 0,
    };

    const totalBalance = accounts.reduce(
      (sum, acc) => sum + (acc.currentBalance || 0),
      0
    );

    const catMap = new Map(
      expenseCategories.map((c) => [c._id.toString(), c])
    );

    const totalMonthExpense = categoryAgg.reduce((s, c) => s + c.total, 0);

    const categoryBreakdown: CategoryBreakdownItem[] = categoryAgg.reduce<
      CategoryBreakdownItem[]
    >((acc, item) => {
      const cat = catMap.get(item._id.toString());
      if (!cat) return acc;
      acc.push({
        categoryId: cat._id.toString(),
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        total: Number(item.total) || 0,
        monthlyBudget: cat.monthlyBudget ?? null,
        percentage:
          totalMonthExpense > 0
            ? Math.round((Number(item.total) / totalMonthExpense) * 1000) / 10
            : 0,
      });
      return acc;
    }, []);

    // Budget progress for all expense categories that have a monthlyBudget
    const spentByCat = new Map(
      categoryAgg.map((c) => [c._id.toString(), c.total])
    );
    const budgetProgress: CategoryBreakdownItem[] = expenseCategories
      .filter((c) => typeof c.monthlyBudget === "number" && c.monthlyBudget > 0)
      .map((c) => {
        const spent = spentByCat.get(c._id.toString()) ?? 0;
        const budget = c.monthlyBudget as number;
        return {
          categoryId: c._id.toString(),
          name: c.name,
          color: c.color,
          icon: c.icon,
          total: spent,
          monthlyBudget: budget,
          percentage: Math.round((spent / budget) * 1000) / 10,
        };
      })
      .sort((a, b) => b.percentage - a.percentage);

    const scopeBreakdown = {
      personal: { income: 0, expense: 0 },
      business: { income: 0, expense: 0 },
    };
    for (const row of scopeAgg) {
      const s = row._id.scope as "personal" | "business";
      const t = row._id.type as "income" | "expense";
      if (scopeBreakdown[s] && (t === "income" || t === "expense")) {
        scopeBreakdown[s][t] = row.total;
      }
    }

    return NextResponse.json({
      year,
      month,
      kpis: {
        totalIncome: selectedMonthStats.income,
        totalExpense: selectedMonthStats.expense,
        netSavings: selectedMonthStats.netSavings,
        totalBalance,
      },
      monthlyTrend,
      categoryBreakdown,
      budgetProgress,
      scopeBreakdown,
    });
  } catch (err) {
    return serverError(err, "Failed to compute analytics");
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin, serverError } from "@/lib/api-helpers";
import { User } from "@/models/User";
import { Account } from "@/models/Account";
import { Category } from "@/models/Category";
import { Transaction } from "@/models/Transaction";
import { hashPassword } from "@/lib/auth";
import { adminCreateUserSchema } from "@/lib/validations";

const STARTER_CATEGORIES = [
  { name: "Salary", type: "income" as const, color: "#10b981", icon: "Briefcase" },
  { name: "Freelance", type: "income" as const, color: "#3b82f6", icon: "Laptop" },
  { name: "Business Revenue", type: "income" as const, color: "#8b5cf6", icon: "Building2" },
  { name: "Food & Dining", type: "expense" as const, color: "#f59e0b", icon: "Utensils" },
  { name: "Transport & Fuel", type: "expense" as const, color: "#ef4444", icon: "Fuel" },
  { name: "Bills & Utilities", type: "expense" as const, color: "#06b6d4", icon: "Zap" },
  { name: "Software & Hosting", type: "expense" as const, color: "#6366f1", icon: "Server" },
];

export async function GET() {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  try {
    const [users, accountCounts, txCounts] = await Promise.all([
      User.find().select("-passwordHash").sort({ createdAt: -1 }).lean(),
      Account.aggregate([
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
    ]);

    const accMap = new Map(
      accountCounts.map((a) => [a._id.toString(), a.count as number])
    );
    const txMap = new Map(
      txCounts.map((t) => [t._id.toString(), t.count as number])
    );

    const enriched = users.map((u) => ({
      ...u,
      _id: u._id.toString(),
      accountCount: accMap.get(u._id.toString()) ?? 0,
      transactionCount: txMap.get(u._id.toString()) ?? 0,
    }));

    return NextResponse.json({ users: enriched });
  } catch (err) {
    return serverError(err, "Failed to fetch accounts");
  }
}

export async function POST(request: NextRequest) {
  const { error } = await requireSuperAdmin();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = adminCreateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const created = await User.create({
      name: parsed.data.name,
      email,
      passwordHash,
      role: "user",
      isActive: true,
      currency: parsed.data.currency.toUpperCase(),
    });

    if (parsed.data.createStarterCategories) {
      await Category.insertMany(
        STARTER_CATEGORIES.map((c) => ({
          userId: created._id,
          name: c.name,
          type: c.type,
          color: c.color,
          icon: c.icon,
          monthlyBudget: null,
        }))
      );
    }

    return NextResponse.json(
      {
        user: {
          _id: created._id.toString(),
          name: created.name,
          email: created.email,
          role: created.role,
          isActive: created.isActive,
          currency: created.currency,
          createdAt: created.createdAt,
          accountCount: 0,
          transactionCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return serverError(err, "Failed to create account");
  }
}

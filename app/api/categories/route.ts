import { NextRequest, NextResponse } from "next/server";
import { requireApiSession, serverError } from "@/lib/api-helpers";
import { Category } from "@/models/Category";
import { categorySchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  const { session, error } = await requireApiSession();
  if (error) return error;

  try {
    const type = request.nextUrl.searchParams.get("type");
    const filter: Record<string, unknown> = { userId: session.userId };
    if (type === "income" || type === "expense") {
      filter.type = type;
    }

    const categories = await Category.find(filter)
      .sort({ type: 1, name: 1 })
      .lean();

    return NextResponse.json({ categories });
  } catch (err) {
    return serverError(err, "Failed to fetch categories");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;

    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category data" },
        { status: 400 }
      );
    }

    const category = await Category.create({
      userId: session.userId,
      name: parsed.data.name,
      type: parsed.data.type,
      color: parsed.data.color,
      icon: parsed.data.icon,
      monthlyBudget:
        parsed.data.type === "expense"
          ? parsed.data.monthlyBudget ?? null
          : null,
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return serverError(err, "Failed to create category");
  }
}

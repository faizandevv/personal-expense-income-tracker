import { NextRequest, NextResponse } from "next/server";
import { requireApiSession, serverError } from "@/lib/api-helpers";
import { Account } from "@/models/Account";
import { accountSchema } from "@/lib/validations";

export async function GET() {
  const { session, error } = await requireApiSession();
  if (error) return error;

  try {
    const accounts = await Account.find({ userId: session.userId })
      .sort({ createdAt: 1 })
      .lean();

    return NextResponse.json({ accounts });
  } catch (err) {
    return serverError(err, "Failed to fetch accounts");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;

    const body = await request.json();
    const parsed = accountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid account data" },
        { status: 400 }
      );
    }

    const account = await Account.create({
      userId: session.userId,
      name: parsed.data.name,
      type: parsed.data.type,
      openingBalance: parsed.data.openingBalance,
      currentBalance: parsed.data.openingBalance,
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    return serverError(err, "Failed to create account");
  }
}

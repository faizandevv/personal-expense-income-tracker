import { NextRequest, NextResponse } from "next/server";
import {
  isValidObjectId,
  requireSuperAdmin,
  serverError,
} from "@/lib/api-helpers";
import { User } from "@/models/User";
import { Account } from "@/models/Account";
import { Category } from "@/models/Category";
import { Transaction } from "@/models/Transaction";
import { hashPassword } from "@/lib/auth";
import { adminUpdateUserSchema } from "@/lib/validations";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSuperAdmin();
  if (error) return error;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const target = await User.findById(id);
    if (!target) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (
      id === session.userId &&
      parsed.data.isActive === false
    ) {
      return NextResponse.json(
        { error: "You cannot suspend your own Super Admin account" },
        { status: 400 }
      );
    }

    if (parsed.data.email !== undefined) {
      const normalized = parsed.data.email.toLowerCase();
      if (normalized !== target.email) {
        const duplicate = await User.findOne({ email: normalized });
        if (duplicate) {
          return NextResponse.json(
            { error: "Email is already in use by another account" },
            { status: 409 }
          );
        }
        target.email = normalized;
      }
    }

    if (parsed.data.name !== undefined) target.name = parsed.data.name;
    if (parsed.data.currency !== undefined) {
      target.currency = parsed.data.currency.toUpperCase();
    }
    if (parsed.data.isActive !== undefined) {
      target.isActive = parsed.data.isActive;
    }
    if (parsed.data.password && parsed.data.password.length >= 6) {
      target.passwordHash = await hashPassword(parsed.data.password);
    }

    await target.save();

    return NextResponse.json({
      user: {
        _id: target._id.toString(),
        name: target.name,
        email: target.email,
        role: target.role,
        isActive: target.isActive,
        currency: target.currency,
        createdAt: target.createdAt,
      },
    });
  } catch (err) {
    return serverError(err, "Failed to update account");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSuperAdmin();
  if (error) return error;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    if (id === session.userId) {
      return NextResponse.json(
        { error: "You cannot delete your own Super Admin account" },
        { status: 400 }
      );
    }

    const target = await User.findById(id);
    if (!target) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    // Cascade delete all isolated tenant data
    await Promise.all([
      Transaction.deleteMany({ userId: id }),
      Account.deleteMany({ userId: id }),
      Category.deleteMany({ userId: id }),
      User.deleteOne({ _id: id }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    return serverError(err, "Failed to delete account");
  }
}

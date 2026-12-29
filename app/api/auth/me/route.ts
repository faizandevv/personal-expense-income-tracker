import { NextRequest, NextResponse } from "next/server";
import { requireApiSession, serverError } from "@/lib/api-helpers";
import { User } from "@/models/User";
import { settingsSchema } from "@/lib/validations";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

export async function GET() {
  const { session, error } = await requireApiSession();
  if (error) return error;

  try {
    const user = await User.findById(session.userId)
      .select("-passwordHash")
      .lean();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (err) {
    return serverError(err, "Failed to fetch profile");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { session, error } = await requireApiSession();
    if (error) return error;

    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const updated = await User.findByIdAndUpdate(
      session.userId,
      {
        name: parsed.data.name,
        currency: parsed.data.currency.toUpperCase(),
      },
      { new: true }
    )
      .select("-passwordHash")
      .lean();

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const token = await signSessionToken({
      userId: session.userId,
      email: updated.email,
      name: updated.name,
      role: updated.role === "super_admin" ? "super_admin" : "user",
      currency: updated.currency,
    });

    const response = NextResponse.json({ user: updated });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    return serverError(err, "Failed to update settings");
  }
}

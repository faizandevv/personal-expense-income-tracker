import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getSession, type SessionPayload } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

export async function requireApiSession(): Promise<
  | { session: SessionPayload; error: null }
  | { session: null; error: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  await connectToDatabase();
  return { session, error: null };
}

export async function requireSuperAdmin(): Promise<
  | { session: SessionPayload; error: null }
  | { session: null; error: NextResponse }
> {
  const { session, error } = await requireApiSession();
  if (error) return { session: null, error };

  if (session.role !== "super_admin") {
    return {
      session: null,
      error: NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      ),
    };
  }

  const dbUser = await User.findById(session.userId)
    .select("role isActive")
    .lean();
  if (!dbUser || dbUser.role !== "super_admin" || !dbUser.isActive) {
    return {
      session: null,
      error: NextResponse.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      ),
    };
  }

  return { session, error: null };
}

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export function serverError(err: unknown, fallback = "Internal server error") {
  console.error(err);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

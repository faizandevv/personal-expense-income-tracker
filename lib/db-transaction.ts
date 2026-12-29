import mongoose, { ClientSession } from "mongoose";

/**
 * Executes a database operation inside a MongoDB multi-document transaction
 * when running on a replica set / mongos. If the connected MongoDB server is a
 * standalone instance (error code 20 / IllegalOperation), it transparently falls
 * back to executing without a session so atomic `$inc` operations still work.
 */
export async function runWithOptionalTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error: unknown) {
    const err = error as { code?: number; message?: string };
    const isStandaloneError =
      err?.code === 20 ||
      err?.message?.includes("Transaction numbers are only allowed") ||
      err?.message?.includes("replica set");

    if (isStandaloneError) {
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

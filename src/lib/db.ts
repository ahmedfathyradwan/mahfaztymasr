import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not configured in environment variables");
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
      })
      .then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}

/**
 * Runs a callback inside a MongoDB ACID transaction when supported (replica set / Atlas).
 * Falls back gracefully to a non-transactional execution on standalone local MongoDB
 * instances (error code 20 / IllegalOperation) while logging a warning in dev.
 */
export async function withOptionalTransaction<T>(
  fn: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  const conn = await connectDB();
  let session: mongoose.ClientSession | null = null;

  try {
    session = await conn.startSession();
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (error: unknown) {
    const err = error as { code?: number; codeName?: string; message?: string };
    const isStandaloneError =
      err?.code === 20 ||
      err?.codeName === "IllegalOperation" ||
      (typeof err?.message === "string" &&
        err.message.includes("Transaction numbers are only allowed on a replica set"));

    if (isStandaloneError) {
      if (session) {
        await session.endSession().catch(() => {});
        session = null;
      }
      if (process.env.NODE_ENV !== "production") {
        console.warn(
          "[DB] MongoDB standalone instance detected; executing without multi-doc transaction. Use a replica set or MongoDB Atlas in production."
        );
      }
      return await fn(null);
    }

    throw error;
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

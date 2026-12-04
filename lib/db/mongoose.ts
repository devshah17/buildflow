import mongoose, { type ClientSession, type Mongoose } from 'mongoose';
import { getServerEnv } from '@/lib/config/env';

interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

declare global {
  var __buildflowMongooseCache: MongooseCache | undefined;
}

const globalCache: MongooseCache = globalThis.__buildflowMongooseCache ?? {
  conn: null,
  promise: null,
};

if (!globalThis.__buildflowMongooseCache) {
  globalThis.__buildflowMongooseCache = globalCache;
}

/**
 * Establishes and caches a MongoDB connection via Mongoose across server invocations and HMR.
 */
export async function connectToDatabase(): Promise<Mongoose> {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  if (!globalCache.promise) {
    const { MONGODB_URI } = getServerEnv();
    mongoose.set('strictQuery', true);

    globalCache.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
      })
      .then((instance) => {
        globalCache.conn = instance;
        return instance;
      })
      .catch((error: unknown) => {
        globalCache.promise = null;
        throw error;
      });
  }

  return globalCache.promise;
}

/**
 * Executes a callback inside a MongoDB transaction session and commits or aborts atomically.
 */
export async function withTransaction<T>(
  operation: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const conn = await connectToDatabase();
  const session = await conn.startSession();

  try {
    let result: T | undefined;
    let executed = false;
    await session.withTransaction(async () => {
      result = await operation(session);
      executed = true;
    });
    if (!executed) {
      throw new Error('Transaction did not execute');
    }
    return result as T;
  } finally {
    await session.endSession();
  }
}

export interface DatabaseHealth {
  status: 'connected' | 'disconnected' | 'error';
  latencyMs: number | null;
  readyState: number;
}

/**
 * Checks MongoDB connectivity and round-trip latency for health probes.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const startedAt = Date.now();
  try {
    const conn = await connectToDatabase();
    const db = conn.connection.db;
    if (!db) {
      return {
        status: 'disconnected',
        latencyMs: null,
        readyState: conn.connection.readyState,
      };
    }
    await db.admin().ping();
    return {
      status: 'connected',
      latencyMs: Date.now() - startedAt,
      readyState: conn.connection.readyState,
    };
  } catch {
    return {
      status: 'error',
      latencyMs: null,
      readyState: mongoose.connection.readyState,
    };
  }
}

import type { Session } from "contracts";
import type { Db } from "db";
import { sql } from "kysely";
import type { OpenSessionOptions, StoredSession } from "./types.ts";

/** Opens a snapshot at the current projection revision. */
export const openSession = async (db: Db, { ttlMs }: OpenSessionOptions): Promise<Session> => {
  const state = await db
    .selectFrom("projection_state")
    .select(["revision", "row_count"])
    .executeTakeFirstOrThrow();
  const created = await db
    .insertInto("grid_sessions")
    .values({ revision: state.revision, expires_at: new Date(Date.now() + ttlMs) })
    .returning(["id", "expires_at"])
    .executeTakeFirstOrThrow();
  await db
    .deleteFrom("grid_sessions")
    .where("expires_at", "<", sql<Date>`now() - interval '1 hour'`)
    .execute();
  return {
    sessionId: created.id,
    revision: state.revision,
    expiresAt: created.expires_at.getTime(),
    estimatedTotal: state.row_count,
  };
};

/**
 * The session's snapshot revision, sliding its expiry forward by `ttlMs`; `null` when it does not
 * exist or already expired (the client then rebases on a new session).
 */
export const touchSession = async (
  db: Db,
  sessionId: string,
  ttlMs: number,
): Promise<StoredSession | null> => {
  const touched = await db
    .updateTable("grid_sessions")
    .set({ expires_at: new Date(Date.now() + ttlMs) })
    .where("id", "=", sessionId)
    .where("expires_at", ">", new Date())
    .returning(["id", "revision", "expires_at"])
    .executeTakeFirst();
  return touched
    ? { sessionId: touched.id, revision: touched.revision, expiresAt: touched.expires_at.getTime() }
    : null;
};

/** Fault switch: every open session expires now. */
export const expireAllSessions = async (db: Db) => {
  const expired = await db
    .updateTable("grid_sessions")
    .set({ expires_at: new Date() })
    .where("expires_at", ">", new Date())
    .executeTakeFirst();
  return Number(expired.numUpdatedRows);
};

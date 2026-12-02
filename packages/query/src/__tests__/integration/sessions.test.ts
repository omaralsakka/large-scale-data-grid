import type { Db } from "db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expireAllSessions, openSession, touchSession } from "../../sessions.ts";
import { SEEDED_ROWS, startQueryStack } from "../mocks/queryHarness.ts";

const TTL_MS = 60_000;

let db: Db;
let stop: () => Promise<void>;

beforeAll(async () => {
  ({ db, stop } = await startQueryStack());
});

afterAll(async () => {
  await stop();
});

describe("sessions", () => {
  it("opens a snapshot at the current revision with the table size", async () => {
    const session = await openSession(db, { ttlMs: TTL_MS });

    expect(session.revision).toBe(0);
    expect(session.estimatedTotal).toBe(SEEDED_ROWS);
    expect(session.expiresAt).toBeGreaterThan(Date.now());
  });

  it("slides an open session forward and refuses an expired one", async () => {
    const session = await openSession(db, { ttlMs: TTL_MS });

    const touched = await touchSession(db, session.sessionId, TTL_MS);
    await expireAllSessions(db);
    const afterExpiry = await touchSession(db, session.sessionId, TTL_MS);

    expect(touched?.revision).toBe(session.revision);
    expect(afterExpiry).toBeNull();
  });
});

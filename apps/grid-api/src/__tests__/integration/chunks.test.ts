import type { Chunk, Session } from "contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startGridApi } from "../mocks/apiHarness.ts";

let api: Awaited<ReturnType<typeof startGridApi>>;

beforeAll(async () => {
  api = await startGridApi();
});

afterAll(async () => {
  await api.stop();
});

const openSession = async () =>
  (await api.app.inject({ method: "POST", url: "/api/sessions" })).json<Session>();

const getChunk = (sessionId: string, cursor = "start") =>
  api.app.inject({
    method: "GET",
    url: `/api/sessions/${sessionId}/chunks?cursor=${cursor}&limit=100`,
  });

const setFaults = (payload: object) =>
  api.app.inject({ method: "POST", url: "/admin/faults", payload });

describe("sessions and chunks over HTTP", () => {
  it("opens a session and pages by cursor, the repeat from Redis", async () => {
    const session = await openSession();
    const first = (await getChunk(session.sessionId)).json<Chunk>();
    const second = (await getChunk(session.sessionId, first.nextCursor ?? "")).json<Chunk>();
    const repeat = (await getChunk(session.sessionId)).json<Chunk>();

    expect(session.estimatedTotal).toBe(600);
    expect(first.rows).toHaveLength(100);
    expect(second.rows[0]?.createdAt).toBeLessThan(first.rows.at(-1)?.createdAt ?? 0);
    expect(repeat.source).toBe("redis");
  });

  it("rejects a cursor it never issued and answers 410 for an unknown session", async () => {
    const session = await openSession();

    expect((await getChunk(session.sessionId, "garbage")).statusCode).toBe(400);
    expect((await getChunk("00000000-0000-4000-8000-000000000000")).statusCode).toBe(410);
  });

  it("times out the next chunk once, then serves the same cursor", async () => {
    const session = await openSession();
    await setFaults({ chunkTimeoutNext: true });

    const failed = await getChunk(session.sessionId);
    const retried = await getChunk(session.sessionId);

    expect(failed.statusCode).toBe(504);
    expect(failed.json()).toMatchObject({ error: "chunk_timeout" });
    expect(retried.statusCode).toBe(200);
  });

  it("reads PostgreSQL while Redis is down and expires sessions on demand", async () => {
    const session = await openSession();
    await getChunk(session.sessionId);
    await setFaults({ redisDown: true });
    const withoutRedis = (await getChunk(session.sessionId)).json<Chunk>();
    await setFaults({ redisDown: false, expireSessions: true });

    expect(withoutRedis.source).toBe("postgres");
    expect((await getChunk(session.sessionId)).statusCode).toBe(410);
  });
});

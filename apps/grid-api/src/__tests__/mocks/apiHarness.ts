import type { Change, ServerFrame } from "contracts";
import { createDb, migrate, seed, type Db } from "db";
import { createChunkCache, createRedis } from "query";
import { startPostgres, startRedis } from "testkit";
import { buildServer } from "../../buildServer.ts";
import { createChangeFeed } from "../../services/createChangeFeed.ts";
import { createFaultState } from "../../services/createFaultState.ts";

export const SEEDED_ROWS = 600;

/** Seeded PostgreSQL + Redis containers behind an in-process grid-api with faults enabled. */
export const startGridApi = async () => {
  const [postgres, redisContainer] = await Promise.all([startPostgres(), startRedis()]);
  const db = createDb(postgres.url, 4);
  await migrate(db);
  await seed(db, { rows: SEEDED_ROWS });
  const redis = createRedis(redisContainer.url);
  const faults = createFaultState(() => 0);
  const feed = createChangeFeed();
  const app = buildServer({
    db,
    cache: createChunkCache(redis, { isDown: () => faults.get().redisDown }),
    feed,
    faults,
    enableFaults: true,
    sessionTtlMs: 60_000,
    chunkTimeoutDelayMs: 10,
  });
  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address();
  const port = typeof address === "object" && address ? address.port : 0;

  const stop = async () => {
    await app.close();
    redis.disconnect();
    await db.destroy();
    await Promise.all([postgres.stop(), redisContainer.stop()]);
  };
  return {
    app,
    db,
    feed,
    baseUrl: `http://127.0.0.1:${port}`,
    wsUrl: `ws://127.0.0.1:${port}/ws`,
    stop,
  };
};

/** What the projector does for one insert: change log row, then publish. */
export const recordChange = async (db: Db, revision: number): Promise<Change> => {
  const change: Change = {
    revision,
    kind: "insert",
    id: `cus_live_${revision}`,
    row: {
      id: `cus_live_${revision}`,
      name: "Live Customer",
      email: "live@example.test",
      region: "EU",
      status: "trial",
      plan: "Free",
      orders: 0,
      totalSpend: 0,
      createdAt: Date.parse("2026-12-01T10:00:00.000Z") + revision,
      version: 1,
    },
    at: Date.now(),
  };
  await db
    .insertInto("changes")
    .values({
      revision,
      kind: change.kind,
      customer_id: change.id,
      row: JSON.stringify(change.row),
    })
    .execute();
  await db.updateTable("projection_state").set({ revision }).execute();
  return change;
};

/** A WebSocket client that collects frames and can wait for the next one matching a test. */
export const connectTunnel = async (url: string) => {
  const socket = new WebSocket(url);
  const frames: ServerFrame[] = [];
  const waiters: {
    test: (frame: ServerFrame) => boolean;
    resolve: (frame: ServerFrame) => void;
  }[] = [];

  socket.addEventListener("message", (message: MessageEvent<string>) => {
    const frame = JSON.parse(message.data) as ServerFrame;
    const waiter = waiters.find((candidate) => candidate.test(frame));
    if (!waiter) {
      frames.push(frame);
      return;
    }
    waiters.splice(waiters.indexOf(waiter), 1);
    waiter.resolve(frame);
  });
  await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));

  const next = (test: (frame: ServerFrame) => boolean) =>
    new Promise<ServerFrame>((resolve) => {
      const seen = frames.find(test);
      if (seen) {
        frames.splice(frames.indexOf(seen), 1);
        resolve(seen);
      } else waiters.push({ test, resolve });
    });

  return {
    send: (frame: unknown) => socket.send(JSON.stringify(frame)),
    next,
    frames,
    close: () => socket.close(),
  };
};

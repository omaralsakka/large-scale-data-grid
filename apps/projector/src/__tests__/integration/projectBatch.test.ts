import { CHANGES_CHANNEL, type Change, type CustomerRow } from "contracts";
import { createDb, migrate, seed, type Db } from "db";
import { createRedis, createSubscriber, keysetPage, type RedisClient } from "query";
import { startPostgres, startRedis } from "testkit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPublisher } from "../../services/createPublisher.ts";
import { projectBatch } from "../../services/projectBatch.ts";

const SEEDED_ROWS = 20;

let db: Db;
let redis: RedisClient;
let redisUrl: string;
let stop: () => Promise<void>;

beforeAll(async () => {
  const [postgres, redisContainer] = await Promise.all([startPostgres(), startRedis()]);
  db = createDb(postgres.url, 2);
  await migrate(db);
  await seed(db, { rows: SEEDED_ROWS });
  redisUrl = redisContainer.url;
  redis = createRedis(redisUrl);
  stop = async () => {
    redis.disconnect();
    await db.destroy();
    await Promise.all([postgres.stop(), redisContainer.stop()]);
  };
});

afterAll(async () => {
  await stop();
});

const liveRow = (overrides: Partial<CustomerRow> = {}): CustomerRow => ({
  id: "cus_00000021",
  name: "Ada Lovelace",
  email: "ada@example.test",
  region: "EU",
  status: "trial",
  plan: "Pro",
  orders: 0,
  totalSpend: 0,
  createdAt: Date.parse("2026-12-01T10:00:00.000Z"),
  version: 1,
  ...overrides,
});

const writeOutbox = (kind: Change["kind"], row: CustomerRow | null, id = "cus_00000021") =>
  db
    .insertInto("outbox")
    .values({ customer_id: id, kind, payload: row ? JSON.stringify(row) : null })
    .execute();

const top = (revision: number) =>
  keysetPage(db, { revision, position: null, direction: "after", limit: 1 }).then(
    (page) => page.rows[0],
  );

describe("projectBatch", () => {
  it("gives each outbox event the next revision and records it in the change log", async () => {
    await writeOutbox("insert", liveRow());
    await writeOutbox("update", liveRow({ status: "active", version: 2 }));

    const changes = await projectBatch(db, 100);
    const state = await db.selectFrom("projection_state").selectAll().executeTakeFirstOrThrow();
    const logged = await db.selectFrom("changes").select("revision").execute();

    expect(changes.map((change) => [change.revision, change.kind])).toEqual([
      [1, "insert"],
      [2, "update"],
    ]);
    expect(state).toMatchObject({ revision: 2, row_count: SEEDED_ROWS + 1 });
    expect(logged).toHaveLength(2);
    expect(await projectBatch(db, 100)).toEqual([]);
  });

  it("keeps older snapshots intact: the insert is only visible from its revision", async () => {
    expect((await top(0))?.id).toBe("cus_00000020");
    expect(await top(2)).toMatchObject({ id: "cus_00000021", status: "active", version: 2 });
  });

  it("tombstones a delete at its revision; earlier snapshots still list the row", async () => {
    await writeOutbox("delete", null);
    const [deleted] = await projectBatch(db, 100);

    expect(deleted).toMatchObject({ revision: 3, kind: "delete", row: null });
    expect((await top(2))?.id).toBe("cus_00000021");
    expect((await top(3))?.id).toBe("cus_00000020");
  });

  it("publishes changes on the relay channel in revision order", async () => {
    const subscriber = createSubscriber(redisUrl);
    const received: number[] = [];
    await subscriber.subscribe(CHANGES_CHANNEL);
    const done = new Promise<void>((resolve) => {
      subscriber.on("message", (channel: string, message: string) => {
        if (channel !== CHANGES_CHANNEL) return;
        received.push((JSON.parse(message) as Change).revision);
        if (received.length === 2) resolve();
      });
    });

    await createPublisher(redis)([
      { revision: 4, kind: "insert", id: "a", row: null, at: 0 },
      { revision: 5, kind: "insert", id: "b", row: null, at: 0 },
    ]);
    await done;
    subscriber.disconnect();

    expect(received).toEqual([4, 5]);
  });
});

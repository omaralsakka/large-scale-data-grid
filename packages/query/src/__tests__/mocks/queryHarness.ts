import { createDb, migrate, seed, type Db } from "db";
import { startPostgres, startRedis } from "testkit";
import { createRedis } from "../../createRedis.ts";

export const SEEDED_ROWS = 1_000;

/** A seeded PostgreSQL and a Redis, both throwaway containers. */
export const startQueryStack = async () => {
  const [postgres, redisContainer] = await Promise.all([startPostgres(), startRedis()]);
  const db = createDb(postgres.url, 4);
  await migrate(db);
  await seed(db, { rows: SEEDED_ROWS });
  const redis = createRedis(redisContainer.url);

  const stop = async () => {
    redis.disconnect();
    await db.destroy();
    await Promise.all([postgres.stop(), redisContainer.stop()]);
  };
  return { db, redis, stop };
};

/** A customer the projector would have projected at `revision`. */
export const projectInsert = async (db: Db, revision: number, id: string, createdAt: Date) => {
  await db
    .insertInto("customer_projection")
    .values({
      id,
      name: "Live Customer",
      email: "live.customer@example.test",
      region: "EU",
      status: "trial",
      plan: "Free",
      orders: 0,
      total_spend: 0,
      created_at: createdAt,
      version: 1,
      inserted_rev: revision,
    })
    .execute();
  await db.updateTable("projection_state").set({ revision }).execute();
};

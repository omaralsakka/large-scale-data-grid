import { startPostgres } from "testkit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "../../createDb.ts";
import { migrate } from "../../migrate.ts";
import { seed } from "../../seed.ts";
import { toCustomerRow } from "../../utils/toCustomerRow.ts";

const SEED_ROWS = 2_000;

let db: Db;
let stopPostgres: () => Promise<unknown>;

beforeAll(async () => {
  const postgres = await startPostgres();
  stopPostgres = postgres.stop;
  db = createDb(postgres.url, 2);
  await migrate(db);
  await seed(db, { rows: SEED_ROWS, batchSize: 700 });
});

afterAll(async () => {
  await db.destroy();
  await stopPostgres();
});

const newestFirst = () =>
  db
    .selectFrom("customer_projection")
    .selectAll()
    .orderBy("created_at", "desc")
    .orderBy("id", "desc")
    .limit(3)
    .execute();

describe("schema and seed", () => {
  it("seeds the write table and the projection with the same customers", async () => {
    const countOf = async (table: "customers" | "customer_projection") =>
      (
        await db
          .selectFrom(table)
          .select(db.fn.countAll<number>().as("count"))
          .executeTakeFirstOrThrow()
      ).count;
    const state = await db.selectFrom("projection_state").select("row_count").executeTakeFirst();

    expect(await countOf("customers")).toBe(SEED_ROWS);
    expect(await countOf("customer_projection")).toBe(SEED_ROWS);
    expect(state?.row_count).toBe(SEED_ROWS);
  });

  it("puts the highest customer number first, 47 seconds apart", async () => {
    const [first, second] = (await newestFirst()).map(toCustomerRow);

    expect(first?.id).toBe("cus_00002000");
    expect(second?.id).toBe("cus_00001999");
    expect((first?.createdAt ?? 0) - (second?.createdAt ?? 0)).toBe(47_000);
    expect(first?.email).toMatch(/@example\.test$/);
  });

  it("is a no-op the second time and migrations are already applied", async () => {
    const before = await newestFirst();

    expect(await migrate(db)).toEqual([]);
    expect(await seed(db, { rows: SEED_ROWS })).toBe(false);
    expect(await newestFirst()).toEqual(before);
  });
});

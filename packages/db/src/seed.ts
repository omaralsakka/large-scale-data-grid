import { sql } from "kysely";
import type { Db } from "./createDb.ts";
import {
  FIRST_NAMES,
  ID_DIGITS,
  LAST_NAMES,
  SEED_EPOCH,
  SEED_SPACING_SECONDS,
  WEIGHTED_PLANS,
  WEIGHTED_REGIONS,
  WEIGHTED_STATUSES,
} from "./sampleData.ts";
import type { SeedOptions } from "./types.ts";

const DEFAULT_BATCH = 250_000;

const textArray = (values: readonly string[]) => sql`${sql.val([...values])}::text[]`;

/** 1-based pick from `list` by a hash of the customer number and a salt: same number, same pick. */
const pick = (list: readonly string[], salt: number) =>
  sql`(${textArray(list)})[1 + mod(hashint4(num * 31 + ${salt})::bigint + 2147483648, ${list.length})]`;

const roll = (modulus: number, salt: number) =>
  sql`mod(hashint4(num * 31 + ${salt})::bigint + 2147483648, ${modulus})`;

const insertBatch = (db: Db, first: number, last: number, total: number) =>
  sql`
    WITH numbers AS (SELECT generate_series(${first}::int, ${last}::int) AS num),
    picked AS (
      SELECT
        num,
        ${pick(FIRST_NAMES, 1)} AS first_name,
        ${pick(LAST_NAMES, 2)} AS last_name,
        ${pick(WEIGHTED_REGIONS, 3)} AS region,
        ${pick(WEIGHTED_STATUSES, 4)} AS status,
        ${pick(WEIGHTED_PLANS, 5)} AS plan,
        ${roll(240, 6)}::int AS orders,
        ${roll(9000, 7)} AS spend_factor
      FROM numbers
    ),
    inserted AS (
      INSERT INTO customers (id, name, email, region, status, plan, orders, total_spend, created_at)
      SELECT
        'cus_' || lpad(num::text, ${ID_DIGITS}, '0'),
        first_name || ' ' || last_name,
        lower(first_name || '.' || last_name || mod(num, 1000)::text || '@example.test'),
        region,
        status,
        plan,
        orders,
        orders * (1800 + spend_factor),
        ${SEED_EPOCH}::timestamptz - make_interval(secs => (${total} - num) * ${SEED_SPACING_SECONDS})
      FROM picked
      RETURNING id, name, email, region, status, plan, orders, total_spend, created_at, version
    )
    INSERT INTO customer_projection
      (id, name, email, region, status, plan, orders, total_spend, created_at, version)
    SELECT id, name, email, region, status, plan, orders, total_spend, created_at, version
    FROM inserted
  `.execute(db);

/**
 * Seeds `rows` generated customers into the write table and the projection. A pure function of
 * `rows`: the same count always gives the same customers. Does nothing when customers exist.
 */
export const seed = async (
  db: Db,
  { rows, batchSize = DEFAULT_BATCH, onProgress }: SeedOptions,
) => {
  const existing = await db
    .selectFrom("projection_state")
    .select("row_count")
    .executeTakeFirstOrThrow();
  if (existing.row_count > 0 || rows < 1) return false;

  for (let first = 1; first <= rows; first += batchSize) {
    const last = Math.min(rows, first + batchSize - 1);
    await insertBatch(db, first, last, rows);
    onProgress?.(last);
  }

  await db.updateTable("projection_state").set({ row_count: rows }).execute();
  await sql`SELECT setval('customer_number_seq', ${rows})`.execute(db);
  await sql`ANALYZE customer_projection`.execute(db);
  return true;
};

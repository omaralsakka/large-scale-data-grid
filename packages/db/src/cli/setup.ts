import { z } from "zod";
import { createDb } from "../createDb.ts";
import { migrate } from "../migrate.ts";
import { DEFAULT_SEED_ROWS } from "../sampleData.ts";
import { seed } from "../seed.ts";

const MAX_SEED_ROWS = 10_000_000;

const env = z
  .object({
    DATABASE_URL: z.string().min(1),
    SEED_ROWS: z.coerce.number().int().min(1).max(MAX_SEED_ROWS).default(DEFAULT_SEED_ROWS),
  })
  .parse(process.env);

const db = createDb(env.DATABASE_URL, 1);
const applied = await migrate(db);
console.log(applied.length ? `Applied ${applied.join(", ")}.` : "Migrations up to date.");

const startedAt = Date.now();
const seeded = await seed(db, {
  rows: env.SEED_ROWS,
  onProgress: (count) => console.log(`Seeded ${count.toLocaleString("en-US")} customers…`),
});
console.log(
  seeded
    ? `Seeded ${env.SEED_ROWS.toLocaleString("en-US")} customers in ${Math.round((Date.now() - startedAt) / 1000)} s.`
    : "Customers already seeded; nothing to do.",
);
await db.destroy();

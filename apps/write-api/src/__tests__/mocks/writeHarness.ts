import type { CreateCustomerBody } from "contracts";
import { createDb, migrate, seed, type Db } from "db";
import { startPostgres } from "testkit";
import { buildServer } from "../../buildServer.ts";

export const SEEDED_ROWS = 50;

export const startWriteApi = async (random?: () => number) => {
  const postgres = await startPostgres();
  const db = createDb(postgres.url, 4);
  await migrate(db);
  await seed(db, { rows: SEEDED_ROWS });
  const { app, writer } = buildServer({ db, enableFaults: true, random });
  await app.ready();

  const stop = async () => {
    await app.close();
    await db.destroy();
    await postgres.stop();
  };
  return { app, db, writer, stop };
};

export const outboxOf = (db: Db, customerId: string) =>
  db
    .selectFrom("outbox")
    .select(["kind", "payload"])
    .where("customer_id", "=", customerId)
    .orderBy("id")
    .execute();

export const createMockCustomer = (
  overrides: Partial<CreateCustomerBody> = {},
): CreateCustomerBody => ({
  name: "Ada Lovelace",
  email: "ada.lovelace@example.test",
  region: "EU",
  status: "trial",
  plan: "Pro",
  orders: 0,
  totalSpend: 0,
  ...overrides,
});

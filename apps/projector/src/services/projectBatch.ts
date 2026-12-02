import { customerRowSchema, type Change, type CustomerRow } from "contracts";
import type { Database, Db } from "db";
import type { Transaction } from "kysely";

const projectionValues = (row: CustomerRow) => ({
  name: row.name,
  email: row.email,
  region: row.region,
  status: row.status,
  plan: row.plan,
  orders: row.orders,
  total_spend: row.totalSpend,
  created_at: new Date(row.createdAt),
  version: row.version,
});

/** Applies one outbox event to the projection at `revision`; returns the row delta. */
const apply = async (
  trx: Transaction<Database>,
  revision: number,
  kind: Change["kind"],
  id: string,
  row: CustomerRow | null,
) => {
  if (kind === "insert" && row) {
    const inserted = await trx
      .insertInto("customer_projection")
      .values({ id, ...projectionValues(row), inserted_rev: revision })
      .onConflict((conflict) => conflict.column("id").doNothing())
      .executeTakeFirst();
    return Number(inserted.numInsertedOrUpdatedRows ?? 0);
  }
  if (kind === "update" && row) {
    await trx
      .updateTable("customer_projection")
      .set(projectionValues(row))
      .where("id", "=", id)
      .where("version", "<", row.version)
      .execute();
    return 0;
  }
  const deleted = await trx
    .updateTable("customer_projection")
    .set({ deleted_rev: revision })
    .where("id", "=", id)
    .where("deleted_rev", "is", null)
    .executeTakeFirst();
  return -Number(deleted.numUpdatedRows);
};

/**
 * Moves up to `batchSize` outbox events into the read model. Each event gets the next revision,
 * a change-log row and its outbox row marked projected, all in one transaction; `SKIP LOCKED`
 * lets a second projector run without double-applying.
 */
export const projectBatch = (db: Db, batchSize: number) =>
  db.transaction().execute(async (trx) => {
    const pending = await trx
      .selectFrom("outbox")
      .select(["id", "customer_id", "kind", "payload"])
      .where("projected_at", "is", null)
      .orderBy("id")
      .limit(batchSize)
      .forUpdate()
      .skipLocked()
      .execute();
    if (pending.length === 0) return [];

    const state = await trx
      .selectFrom("projection_state")
      .select(["revision", "row_count"])
      .forUpdate()
      .executeTakeFirstOrThrow();
    let { revision, row_count: rowCount } = state;
    const changes: Change[] = [];

    for (const event of pending) {
      revision += 1;
      const row = event.payload === null ? null : customerRowSchema.parse(event.payload);
      rowCount += await apply(trx, revision, event.kind, event.customer_id, row);
      const recorded = await trx
        .insertInto("changes")
        .values({
          revision,
          kind: event.kind,
          customer_id: event.customer_id,
          row: row ? JSON.stringify(row) : null,
        })
        .returning("created_at")
        .executeTakeFirstOrThrow();
      changes.push({
        revision,
        kind: event.kind,
        id: event.customer_id,
        row,
        at: recorded.created_at.getTime(),
      });
    }

    await trx
      .updateTable("outbox")
      .set({ projected_at: new Date() })
      .where(
        "id",
        "in",
        pending.map((event) => event.id),
      )
      .execute();
    await trx.updateTable("projection_state").set({ revision, row_count: rowCount }).execute();
    return changes;
  });

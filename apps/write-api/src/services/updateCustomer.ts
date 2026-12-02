import type { UpdateCustomerBody } from "contracts";
import { toCustomerRow, type Db } from "db";
import { sql } from "kysely";

/** Applies the patch, bumps the version and records the new row in the outbox, atomically. */
export const updateCustomer = (db: Db, id: string, patch: UpdateCustomerBody) =>
  db.transaction().execute(async (trx) => {
    const { totalSpend, ...columns } = patch;
    const updated = await trx
      .updateTable("customers")
      .set({
        ...columns,
        ...(totalSpend === undefined ? {} : { total_spend: totalSpend }),
        version: sql<number>`version + 1`,
        updated_at: new Date(),
      })
      .where("id", "=", id)
      .where("deleted_at", "is", null)
      .returningAll()
      .executeTakeFirst();
    if (!updated) return null;
    const row = toCustomerRow(updated);
    await trx
      .insertInto("outbox")
      .values({ customer_id: id, kind: "update", payload: JSON.stringify(row) })
      .execute();
    return row;
  });

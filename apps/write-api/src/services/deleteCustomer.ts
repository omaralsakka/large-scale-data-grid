import type { Db } from "db";

/** Soft-deletes the customer and records the delete in the outbox, atomically. */
export const deleteCustomer = (db: Db, id: string) =>
  db.transaction().execute(async (trx) => {
    const deleted = await trx
      .updateTable("customers")
      .set({ deleted_at: new Date() })
      .where("id", "=", id)
      .where("deleted_at", "is", null)
      .returning("id")
      .executeTakeFirst();
    if (!deleted) return false;
    await trx
      .insertInto("outbox")
      .values({ customer_id: id, kind: "delete", payload: null })
      .execute();
    return true;
  });

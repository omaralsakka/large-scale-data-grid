import type { CreateCustomerBody } from "contracts";
import { customerId, toCustomerRow, type Db } from "db";
import { sql } from "kysely";

/**
 * Inserts the customer and its outbox event in one transaction, so the projector can never miss
 * a write. `created_at` is strictly newer than every existing customer, so it sorts on top.
 */
export const createCustomer = (db: Db, body: CreateCustomerBody) =>
  db.transaction().execute(async (trx) => {
    const { number } = await sql<{
      number: number;
    }>`SELECT nextval('customer_number_seq') AS number`
      .execute(trx)
      .then((result) => result.rows[0] ?? { number: 0 });
    const created = await trx
      .insertInto("customers")
      .values({
        id: customerId(number),
        name: body.name,
        email: body.email,
        region: body.region,
        status: body.status,
        plan: body.plan,
        orders: body.orders,
        total_spend: body.totalSpend,
        created_at: sql<Date>`GREATEST(
          date_trunc('milliseconds', now()),
          (SELECT max(created_at) FROM customers) + interval '1 millisecond'
        )`,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    const row = toCustomerRow(created);
    await trx
      .insertInto("outbox")
      .values({ customer_id: row.id, kind: "insert", payload: JSON.stringify(row) })
      .execute();
    return row;
  });

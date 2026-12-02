import { toCustomerRow, type Db } from "db";
import { sql } from "kysely";
import type { KeysetInput, KeysetPage } from "./types.ts";

const comparison = (direction: KeysetInput["direction"], inclusive: boolean) => {
  if (direction === "after") return inclusive ? sql.raw("<=") : sql.raw("<");
  return inclusive ? sql.raw(">=") : sql.raw(">");
};

/**
 * One keyset page of the projection as it was at `revision`, newest first. Reads `limit + 1`
 * rows so it knows whether another page follows, and never uses OFFSET: page 50,000 costs the
 * same as page 1.
 */
export const keysetPage = async (
  db: Db,
  { revision, position, direction, limit }: KeysetInput,
): Promise<KeysetPage> => {
  const order = direction === "after" ? "desc" : "asc";
  let query = db
    .selectFrom("customer_projection")
    .select([
      "id",
      "name",
      "email",
      "region",
      "status",
      "plan",
      "orders",
      "total_spend",
      "created_at",
      "version",
    ])
    .where("inserted_rev", "<=", revision)
    .where((where) =>
      where.or([where("deleted_rev", "is", null), where("deleted_rev", ">", revision)]),
    )
    .orderBy("created_at", order)
    .orderBy("id", order)
    .limit(limit + 1);

  if (position) {
    const operator = comparison(direction, position.inclusive ?? false);
    query = query.where(
      sql<boolean>`(created_at, id) ${operator} (${new Date(position.createdAt)}, ${position.id})`,
    );
  } else if (direction === "before") {
    return { rows: [], hasMore: false };
  }

  const found = await query.execute();
  const page = found.slice(0, limit).map(toCustomerRow);
  return {
    rows: direction === "after" ? page : page.reverse(),
    hasMore: found.length > limit,
  };
};

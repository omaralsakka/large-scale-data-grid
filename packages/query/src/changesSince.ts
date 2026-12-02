import { changeSchema, type Change } from "contracts";
import type { Db } from "db";

const REPLAY_LIMIT = 1_000;

/** Projected changes after `revision`, oldest first: what a reconnecting client missed. */
export const changesSince = async (
  db: Db,
  revision: number,
  limit = REPLAY_LIMIT,
): Promise<Change[]> => {
  const rows = await db
    .selectFrom("changes")
    .select(["revision", "kind", "customer_id", "row", "created_at"])
    .where("revision", ">", revision)
    .orderBy("revision", "asc")
    .limit(limit)
    .execute();
  return rows.map((stored) =>
    changeSchema.parse({
      revision: stored.revision,
      kind: stored.kind,
      id: stored.customer_id,
      row: stored.row ?? null,
      at: stored.created_at.getTime(),
    }),
  );
};

import { Kysely, PostgresDialect } from "kysely";
import pgDriver from "pg";
import type { Database } from "./types.ts";

const INT8_OID = 20;

// Revisions, counts and cents fit in a JS number; strings would leak into every response.
pgDriver.types.setTypeParser(INT8_OID, (value) => Number(value));

export const createDb = (connectionString: string, maxConnections = 10) =>
  new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pgDriver.Pool({ connectionString, max: maxConnections }),
    }),
  });

export type Db = ReturnType<typeof createDb>;

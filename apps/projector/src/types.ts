import type { Change } from "contracts";
import type { Db } from "db";
import type { Logger } from "pino";
import type { RedisClient } from "query";

export interface ProjectorDeps {
  db: Db;
  redis: RedisClient;
  log: Logger;
  pollMs: number;
  batchSize: number;
}

export type Publish = (changes: readonly Change[]) => Promise<void>;

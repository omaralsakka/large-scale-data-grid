import type { LiveInterval, LiveState } from "contracts";
import type { Db } from "db";
import type { FastifyBaseLogger, FastifyServerOptions } from "fastify";

export interface LiveWriter {
  get: () => LiveState;
  set: (intervalMs: LiveInterval) => LiveState;
  /** One write, as the timer would make it. */
  tick: () => Promise<void>;
  stop: () => void;
}

export interface LiveWriterOptions {
  db: Db;
  log: FastifyBaseLogger;
  random?: () => number;
}

export interface WriteApiDeps {
  db: Db;
  enableFaults: boolean;
  logger?: FastifyServerOptions["logger"];
  random?: () => number;
}

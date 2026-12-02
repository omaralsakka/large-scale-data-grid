import { createDb } from "db";
import { pino } from "pino";
import { createRedis } from "query";
import { loadConfig } from "./config.ts";
import { createPublisher } from "./services/createPublisher.ts";
import { runProjector } from "./services/runProjector.ts";

const config = loadConfig();
const log = pino({ level: config.logLevel });
const db = createDb(config.databaseUrl, 2);
const redis = createRedis(config.redisUrl);
redis.on("error", (error) => log.warn({ err: error }, "redis error"));

const controller = new AbortController();
const running = runProjector(
  { db, redis, log, pollMs: config.pollMs, batchSize: config.batchSize },
  createPublisher(redis),
  controller.signal,
);

const shutdown = async (signal: string) => {
  log.info({ signal }, "shutting down");
  controller.abort();
  await running;
  redis.disconnect();
  await db.destroy();
  process.exit(0);
};

process.once("SIGTERM", (signal) => void shutdown(signal));
process.once("SIGINT", (signal) => void shutdown(signal));
log.info("projector running");

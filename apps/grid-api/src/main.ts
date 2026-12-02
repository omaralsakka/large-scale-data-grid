import { changeSchema, CHANGES_CHANNEL } from "contracts";
import { createDb } from "db";
import { createChunkCache, createRedis, createSubscriber } from "query";
import { buildServer } from "./buildServer.ts";
import { loadConfig } from "./config.ts";
import { createChangeFeed } from "./services/createChangeFeed.ts";
import { createFaultState } from "./services/createFaultState.ts";

const config = loadConfig();
const db = createDb(config.databaseUrl);
const redis = createRedis(config.redisUrl);
const subscriber = createSubscriber(config.redisUrl);
const faults = createFaultState();
const feed = createChangeFeed();

const app = buildServer({
  db,
  cache: createChunkCache(redis, {
    isDown: () => faults.get().redisDown,
    onError: (error) => app.log.warn({ err: error }, "chunk cache unavailable"),
  }),
  feed,
  faults,
  enableFaults: config.enableFaults,
  sessionTtlMs: config.sessionTtlMs,
  chunkTimeoutDelayMs: config.chunkTimeoutDelayMs,
  logger: { level: config.logLevel },
});

redis.on("error", (error) => app.log.warn({ err: error }, "redis error"));
subscriber.on("error", (error) => app.log.warn({ err: error }, "redis subscriber error"));
subscriber.on("message", (channel: string, message: string) => {
  if (channel !== CHANGES_CHANNEL) return;
  const change = changeSchema.safeParse(JSON.parse(message));
  if (change.success) feed.publish(change.data);
});
await subscriber.subscribe(CHANGES_CHANNEL);

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  await app.close();
  subscriber.disconnect();
  redis.disconnect();
  await db.destroy();
  process.exit(0);
};

process.once("SIGTERM", (signal) => void shutdown(signal));
process.once("SIGINT", (signal) => void shutdown(signal));

await app.listen({ port: config.port, host: config.host });

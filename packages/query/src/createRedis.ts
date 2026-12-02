import { Redis } from "ioredis";

const COMMAND_TIMEOUT_MS = 250;

/**
 * A Redis client that fails fast: a cache read that waits for a dead Redis is slower than reading
 * PostgreSQL, so commands time out quickly and are not queued while disconnected.
 */
export const createRedis = (url: string) =>
  new Redis(url, {
    commandTimeout: COMMAND_TIMEOUT_MS,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    lazyConnect: false,
  });

/** A second connection for SUBSCRIBE: a subscribed Redis connection cannot run other commands. */
export const createSubscriber = (url: string) =>
  new Redis(url, { maxRetriesPerRequest: null, lazyConnect: false });

import { CHANGES_CHANNEL } from "contracts";
import type { RedisClient } from "query";
import type { Publish } from "../types.ts";

/** The event relay: one Redis PUBLISH per change, in revision order. */
export const createPublisher =
  (redis: RedisClient): Publish =>
  async (changes) => {
    for (const change of changes) await redis.publish(CHANGES_CHANNEL, JSON.stringify(change));
  };

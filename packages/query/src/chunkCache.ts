import type { CachedChunk, ChunkCache, ChunkCacheOptions, RedisClient } from "./types.ts";

const DEFAULT_TTL_SECONDS = 60;

/**
 * Redis in front of the keyset scan. Redis is an optimisation, never a dependency: when it is
 * down (for real, or by the fault switch) every read is a miss and every write is skipped.
 */
export const createChunkCache = (
  redis: RedisClient,
  { ttlSeconds = DEFAULT_TTL_SECONDS, isDown = () => false, onError }: ChunkCacheOptions = {},
): ChunkCache => ({
  get: async (key) => {
    if (isDown()) return null;
    try {
      const cached = await redis.get(key);
      return cached ? (JSON.parse(cached) as CachedChunk) : null;
    } catch (error) {
      onError?.(error);
      return null;
    }
  },
  set: async (key, chunk) => {
    if (isDown()) return;
    try {
      await redis.set(key, JSON.stringify(chunk), "EX", ttlSeconds);
    } catch (error) {
      onError?.(error);
    }
  },
});

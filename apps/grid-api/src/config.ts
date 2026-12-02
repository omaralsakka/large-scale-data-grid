import { z } from "zod";

const FIVE_MINUTES_MS = 300_000;

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3101),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  ENABLE_FAULTS: z.stringbool().default(false),
  SESSION_TTL_MS: z.coerce.number().int().positive().default(FIVE_MINUTES_MS),
  CHUNK_TIMEOUT_DELAY_MS: z.coerce.number().int().nonnegative().default(1500),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export const loadConfig = (env: NodeJS.ProcessEnv = process.env) => {
  const parsed = configSchema.parse(env);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    enableFaults: parsed.ENABLE_FAULTS,
    sessionTtlMs: parsed.SESSION_TTL_MS,
    chunkTimeoutDelayMs: parsed.CHUNK_TIMEOUT_DELAY_MS,
    logLevel: parsed.LOG_LEVEL,
  };
};

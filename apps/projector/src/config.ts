import { z } from "zod";

const configSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  POLL_MS: z.coerce.number().int().positive().default(100),
  BATCH_SIZE: z.coerce.number().int().positive().max(1000).default(100),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export const loadConfig = (env: NodeJS.ProcessEnv = process.env) => {
  const parsed = configSchema.parse(env);
  return {
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    pollMs: parsed.POLL_MS,
    batchSize: parsed.BATCH_SIZE,
    logLevel: parsed.LOG_LEVEL,
  };
};

import { z } from "zod";

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3102),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().min(1),
  ENABLE_FAULTS: z.stringbool().default(false),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export const loadConfig = (env: NodeJS.ProcessEnv = process.env) => {
  const parsed = configSchema.parse(env);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    databaseUrl: parsed.DATABASE_URL,
    enableFaults: parsed.ENABLE_FAULTS,
    logLevel: parsed.LOG_LEVEL,
  };
};

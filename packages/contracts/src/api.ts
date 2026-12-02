import { z } from "zod";
import { START_CURSOR } from "./cursor.ts";
import {
  CHUNK_SIZE,
  customerRowSchema,
  LIVE_INTERVALS_MS,
  MAX_CHUNK_SIZE,
  PLANS,
  REGIONS,
  STATUSES,
} from "./domain.ts";

export const directionSchema = z.enum(["after", "before"]);
export const chunkSourceSchema = z.enum(["redis", "postgres"]);

export const sessionSchema = z.object({
  sessionId: z.string().min(1),
  /** Snapshot revision: chunks show the table as it was at this revision. */
  revision: z.number().int().nonnegative(),
  /** Epoch ms. A chunk request after this answers 410. */
  expiresAt: z.number().int(),
  estimatedTotal: z.number().int().nonnegative(),
});

export const chunkQuerySchema = z.object({
  cursor: z.string().min(1).default(START_CURSOR),
  direction: directionSchema.default("after"),
  limit: z.coerce.number().int().min(1).max(MAX_CHUNK_SIZE).default(CHUNK_SIZE),
});

export const chunkSchema = z.object({
  /** Newest first, whatever the direction. */
  rows: z.array(customerRowSchema),
  /** Cursor for the next chunk in the same direction; `null` when there is none. */
  nextCursor: z.string().nullable(),
  hasMore: z.boolean(),
  source: chunkSourceSchema,
  durationMs: z.number().nonnegative(),
});

export const changeKindSchema = z.enum(["insert", "update", "delete"]);

export const changeSchema = z.object({
  revision: z.number().int().positive(),
  kind: changeKindSchema,
  id: z.string().min(1),
  /** The new row (insert) or new version (update); `null` for a delete. */
  row: customerRowSchema.nullable(),
  at: z.number().int(),
});

export const faultsSchema = z.object({
  /** The next chunk request times out (504). */
  chunkTimeoutNext: z.boolean(),
  /** Share of chunk requests that time out. */
  chunkTimeoutRate: z.number().min(0).max(1),
  /** The chunk cache behaves as if Redis were unreachable: every chunk reads PostgreSQL. */
  redisDown: z.boolean(),
  /** The relay stops delivering changes; clients catch up from the change log on recovery. */
  relayDown: z.boolean(),
});

export const faultPatchSchema = faultsSchema.partial().extend({
  /** Expire every open session now: their next chunk answers 410. */
  expireSessions: z.boolean().optional(),
});

export const liveIntervalSchema = z.union(LIVE_INTERVALS_MS.map((value) => z.literal(value)));

export const liveSettingsSchema = z.object({
  intervalMs: liveIntervalSchema,
});

export const liveStateSchema = liveSettingsSchema.extend({
  /** Writes made by the live writer since the service started. */
  written: z.number().int().nonnegative(),
});

export const createCustomerBodySchema = z.object({
  name: z.string().min(1).max(120),
  email: z.email().max(200),
  region: z.enum(REGIONS),
  status: z.enum(STATUSES).default("trial"),
  plan: z.enum(PLANS).default("Free"),
  orders: z.number().int().nonnegative().default(0),
  totalSpend: z.number().int().nonnegative().default(0),
});

export const updateCustomerBodySchema = createCustomerBodySchema
  .omit({ name: true, email: true, region: true })
  .partial()
  .extend({
    name: z.string().min(1).max(120).optional(),
    email: z.email().max(200).optional(),
    region: z.enum(REGIONS).optional(),
  });

export const apiErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
});

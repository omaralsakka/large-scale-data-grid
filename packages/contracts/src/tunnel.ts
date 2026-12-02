import { z } from "zod";
import { changeSchema, chunkSchema, directionSchema, sessionSchema } from "./api.ts";
import { CHUNK_SIZE, DEFAULT_CREDIT_WINDOW, MAX_CHUNK_SIZE, MAX_CREDIT_WINDOW } from "./domain.ts";

/** Browser → server frames on the one WebSocket. */
export const clientFrameSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("OPEN"),
    window: z.number().int().min(1).max(MAX_CREDIT_WINDOW).default(DEFAULT_CREDIT_WINDOW),
  }),
  z.object({
    type: z.literal("LOAD"),
    chunkId: z.string().min(1),
    cursor: z.string().min(1),
    direction: directionSchema.default("after"),
    limit: z.number().int().min(1).max(MAX_CHUNK_SIZE).default(CHUNK_SIZE),
    /** Keep streaming the following chunks while credits allow. */
    follow: z.boolean().default(false),
  }),
  z.object({ type: z.literal("CHUNK_ACK"), chunkId: z.string().min(1) }),
  z.object({ type: z.literal("ACK"), revision: z.number().int().nonnegative() }),
]);

export const tunnelErrorCodeSchema = z.enum([
  "chunk_timeout",
  "session_expired",
  "no_session",
  "bad_frame",
  "internal",
]);

/** Server → browser frames. */
export const serverFrameSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("READY"), session: sessionSchema }),
  z.object({
    type: z.literal("CHUNK"),
    chunkId: z.string().min(1),
    cursor: z.string().min(1),
    direction: directionSchema,
    /** Sent by the stream without a LOAD for it. */
    streamed: z.boolean(),
    chunk: chunkSchema,
  }),
  z.object({ type: z.literal("CHANGE"), change: changeSchema }),
  z.object({
    type: z.literal("ERROR"),
    chunkId: z.string().optional(),
    cursor: z.string().optional(),
    code: tunnelErrorCodeSchema,
    message: z.string(),
  }),
]);

import { chunkQuerySchema, EVENTS } from "contracts";
import type { FastifyInstance } from "fastify";
import { openSession } from "query";
import { z } from "zod";
import { serveChunk } from "../services/serveChunk.ts";
import type { ApiDeps } from "../types.ts";
import { isValidCursor } from "../utils/isValidCursor.ts";
import { sendError } from "../utils/sendError.ts";

const sessionParamsSchema = z.object({ sessionId: z.uuid() });

/** Mode A: `POST /api/sessions` once, then `GET /api/sessions/:id/chunks?cursor` per chunk. */
export const sessionRoutes = (app: FastifyInstance, deps: ApiDeps) => {
  app.post("/api/sessions", async (request, reply) => {
    const session = await openSession(deps.db, { ttlMs: deps.sessionTtlMs });
    request.log.info({ event: EVENTS.sessionOpen, ...session }, "session opened");
    return reply.code(201).send(session);
  });

  app.get("/api/sessions/:sessionId/chunks", async (request, reply) => {
    const params = sessionParamsSchema.safeParse(request.params);
    if (!params.success)
      return sendError(reply, 410, { error: "session_expired", message: "Unknown session." });

    const query = chunkQuerySchema.safeParse(request.query);
    if (!query.success || !isValidCursor(query.data.cursor))
      return sendError(reply, 400, { error: "validation_failed", message: "Invalid chunk query." });

    const outcome = await serveChunk(
      { deps, log: request.log },
      { sessionId: params.data.sessionId, ...query.data },
    );
    switch (outcome.status) {
      case "ok":
        return outcome.chunk;
      case "expired":
        return sendError(reply, 410, {
          error: "session_expired",
          message: "The snapshot expired. Open a new session and reload around your anchor row.",
        });
      case "timeout":
        return sendError(reply, 504, {
          error: "chunk_timeout",
          message: "The chunk timed out. Retry with the same cursor.",
        });
    }
  });
};

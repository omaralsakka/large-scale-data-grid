import { EVENTS, faultPatchSchema } from "contracts";
import type { FastifyInstance } from "fastify";
import { expireAllSessions } from "query";
import type { ApiDeps } from "../types.ts";
import { sendError } from "../utils/sendError.ts";

/** Dev-only fault switches. Registered only when `ENABLE_FAULTS=true`. */
export const faultRoutes = (app: FastifyInstance, { db, faults, feed }: ApiDeps) => {
  app.get("/admin/faults", () => faults.get());

  app.post("/admin/faults", async (request, reply) => {
    const parsed = faultPatchSchema.safeParse(request.body ?? {});
    if (!parsed.success)
      return sendError(reply, 400, { error: "validation_failed", message: parsed.error.message });

    const { expireSessions, ...patch } = parsed.data;
    const next = faults.patch(patch);
    feed.setRelayDown(next.relayDown);
    const expired = expireSessions ? await expireAllSessions(db) : 0;
    request.log.warn({ event: EVENTS.faultInjected, ...parsed.data, expired }, "faults changed");
    return next;
  });
};

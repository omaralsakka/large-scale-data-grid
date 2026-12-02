import { pingDb } from "db";
import type { FastifyInstance } from "fastify";
import type { ApiDeps } from "../types.ts";
import { sendError } from "../utils/sendError.ts";

/** `/healthz`: the process is up. `/readyz`: it can serve chunks (the database answers). */
export const healthRoutes = (app: FastifyInstance, { db }: ApiDeps) => {
  app.get("/healthz", () => ({ status: "ok" }));

  app.get("/readyz", async (request, reply) => {
    try {
      await pingDb(db);
      return { status: "ready" };
    } catch (error) {
      request.log.warn({ err: error }, "readiness check failed");
      return sendError(reply, 503, { error: "unavailable", message: "Database unavailable" });
    }
  });
};

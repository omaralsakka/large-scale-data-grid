import { liveSettingsSchema } from "contracts";
import type { FastifyInstance } from "fastify";
import type { LiveWriter } from "../types.ts";
import { sendError } from "../utils/sendError.ts";

/** Dev-only: how often the live writer changes customers. */
export const liveRoutes = (app: FastifyInstance, writer: LiveWriter) => {
  app.get("/admin/live", () => writer.get());

  app.post("/admin/live", (request, reply) => {
    const settings = liveSettingsSchema.safeParse(request.body);
    if (!settings.success)
      return sendError(reply, 400, { error: "validation_failed", message: settings.error.message });
    return writer.set(settings.data.intervalMs);
  });
};

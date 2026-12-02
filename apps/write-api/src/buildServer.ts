import Fastify from "fastify";
import { customerRoutes } from "./routes/customerRoutes.ts";
import { liveRoutes } from "./routes/liveRoutes.ts";
import { createLiveWriter } from "./services/createLiveWriter.ts";
import type { WriteApiDeps } from "./types.ts";
import { sendError } from "./utils/sendError.ts";

export const buildServer = (deps: WriteApiDeps) => {
  const app = Fastify({ logger: deps.logger ?? false });
  const writer = createLiveWriter({ db: deps.db, log: app.log, random: deps.random });

  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, "unhandled error");
    return sendError(reply, 500, { error: "internal_error", message: "Internal error" });
  });
  app.setNotFoundHandler((request, reply) =>
    sendError(reply, 404, {
      error: "not_found",
      message: `No route ${request.method} ${request.url}`,
    }),
  );
  app.addHook("onClose", () => writer.stop());

  app.get("/healthz", () => ({ status: "ok" }));
  customerRoutes(app, deps);
  if (deps.enableFaults) liveRoutes(app, writer);

  return { app, writer };
};

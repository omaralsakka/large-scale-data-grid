import websocket from "@fastify/websocket";
import Fastify from "fastify";
import { eventRoutes } from "./routes/eventRoutes.ts";
import { faultRoutes } from "./routes/faultRoutes.ts";
import { healthRoutes } from "./routes/healthRoutes.ts";
import { sessionRoutes } from "./routes/sessionRoutes.ts";
import { tunnelRoutes } from "./routes/tunnelRoutes.ts";
import type { ApiDeps } from "./types.ts";
import { sendError } from "./utils/sendError.ts";

export const buildServer = (deps: ApiDeps) => {
  const app = Fastify({ logger: deps.logger ?? false });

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

  healthRoutes(app, deps);
  sessionRoutes(app, deps);
  eventRoutes(app, deps);
  if (deps.enableFaults) faultRoutes(app, deps);

  void app.register(websocket);
  void app.register((scoped) => Promise.resolve(tunnelRoutes(scoped, deps)));

  return app;
};

import { clientFrameSchema, EVENTS, type ServerFrame } from "contracts";
import type { FastifyInstance } from "fastify";
import { createTunnel } from "../services/createTunnel.ts";
import type { ApiDeps } from "../types.ts";

const OPEN_STATE = 1;

/** Mode B: `GET /ws` upgrades to the tunnel. */
export const tunnelRoutes = (app: FastifyInstance, deps: ApiDeps) => {
  app.get("/ws", { websocket: true }, (socket, request) => {
    request.log.info({ event: EVENTS.tunnelOpen }, "tunnel opened");
    const tunnel = createTunnel({
      deps,
      log: request.log,
      send: (frame: ServerFrame) => socket.send(JSON.stringify(frame)),
      isOpen: () => socket.readyState === OPEN_STATE,
    });

    socket.on("message", (data: Buffer) => {
      let raw: unknown;
      try {
        raw = JSON.parse(data.toString("utf8"));
      } catch {
        raw = null;
      }
      const frame = clientFrameSchema.safeParse(raw);
      if (frame.success) tunnel.receive(frame.data);
      else
        socket.send(
          JSON.stringify({ type: "ERROR", code: "bad_frame", message: "Unknown frame." }),
        );
    });
    socket.on("close", () => tunnel.close());
  });
};

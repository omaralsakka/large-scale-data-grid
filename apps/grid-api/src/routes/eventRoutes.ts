import { EVENTS, type Change } from "contracts";
import type { FastifyInstance } from "fastify";
import { changesSince } from "query";
import { z } from "zod";
import type { ApiDeps } from "../types.ts";
import { sendError } from "../utils/sendError.ts";
import { sseMessage } from "../utils/sseMessage.ts";

const HEARTBEAT_MS = 15_000;
const RECONNECT_MS = 1_000;

const sinceSchema = z.coerce.number().int().nonnegative();

/**
 * Mode A change feed: Server-Sent Events. A reconnect sends `Last-Event-ID` (the last revision
 * the browser saw), so the stream replays what it missed from the change log, then goes live.
 */
export const eventRoutes = (app: FastifyInstance, { db, feed }: ApiDeps) => {
  app.get("/events", async (request, reply) => {
    if (feed.isRelayDown())
      return sendError(reply, 503, { error: "relay_down", message: "The change relay is down." });

    const lastEventId = request.headers["last-event-id"];
    const queried = (request.query as { since?: unknown }).since;
    const since = sinceSchema.safeParse(lastEventId ?? queried);
    if (!since.success)
      return sendError(reply, 400, {
        error: "validation_failed",
        message: "Pass ?since=revision.",
      });

    reply.hijack();
    const stream = reply.raw;
    stream.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    });
    stream.write(`retry: ${RECONNECT_MS}\n\n`);

    let lastSent = since.data;
    let replaying = true;
    const buffered: Change[] = [];
    const send = (change: Change) => {
      if (change.revision <= lastSent) return;
      lastSent = change.revision;
      stream.write(sseMessage(change));
    };

    const close = () => {
      clearInterval(heartbeat);
      unsubscribe();
      stream.end();
    };
    const unsubscribe = feed.subscribe({
      onChange: (change) => (replaying ? buffered.push(change) : send(change)),
      onRelayDown: close,
      onRelayUp: () => undefined,
    });
    const heartbeat = setInterval(() => stream.write(": heartbeat\n\n"), HEARTBEAT_MS);
    request.raw.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });

    const missed = await changesSince(db, since.data);
    if (missed.length > 0)
      request.log.info(
        { event: EVENTS.relayReplay, since: since.data, count: missed.length },
        "replay",
      );
    for (const change of missed) send(change);
    replaying = false;
    for (const change of buffered) send(change);
  });
};
